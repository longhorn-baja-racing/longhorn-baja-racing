"""
Make the white-on-transparent sponsor logos shown on the dark sponsor wall.

    python3 scripts/sponsor-logos.py

Reads each logo in public/sponsors/ and writes public/sponsors/mono/<name>.png:
the logo's marks in white, everything else transparent, trimmed and at most
480 px wide. The original file is still used for the full-color hover state.

A new sponsor works without running this (the site falls back to a CSS filter),
but logos on a white or photo background look best processed. Add the file to
RULES below if the default ("everything that is not the background") is wrong,
then set `mono` on the sponsor in lib/sponsors.ts.

Needs Pillow 11.2 or newer (for AVIF) and, for SVG logos, rsvg-convert.
"""

import colorsys
import subprocess
import sys
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "sponsors"
OUT = SRC / "mono"


def hsv(p):
    return colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)


def lum(p):
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]


def border_background(im, close):
    """Pixels connected to the image border that look like the border color."""
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.extend([(x, 0), (x, h - 1)])
    for y in range(h):
        q.extend([(0, y), (w - 1, y)])
    while q:
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h) or seen[y * w + x]:
            continue
        p = px[x, y]
        if not close(p):
            continue
        seen[y * w + x] = 1
        q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    return seen


def near(color, tol):
    return lambda p: p[3] < 40 or sum(abs(p[i] - color[i]) for i in range(3)) <= tol


# Which pixels are "logo". Each rule gets the pixel and whether it belongs to
# the border-connected background, and returns coverage from 0 to 1.
RULES = {
    # Badge logos: keep a recognizable shape instead of a solid white blob.
    "solidworks.avif": lambda p, bg: 1.0 if hsv(p)[1] > 0.45 else 0.0,  # red cube, letters cut out
    "ansys.avif": lambda p, bg: 0.0 if bg else min(1.0, max(0.0, (lum(p) - 90) / 60)),  # just the A
    "rallyready.jpg": lambda p, bg: min(1.0, max(0.0, (110 - lum(p)) / 60)),  # just the RR
    "scca.avif": lambda p, bg: 0.0 if bg else (1.0 if lum(p) > 200 or (hsv(p)[1] > 0.5 and p[0] > 150) else 0.0),
    "lcc.avif": lambda p, bg: min(1.0, max(0.0, (lum(p) - 218) / 12)) if hsv(p)[1] < 0.1 else 0.0,
    "umatek.avif": lambda p, bg: 0.0 if bg else min(1.0, max(0.0, (lum(p) - 25) / 30)),
    "united_mechanical.avif": lambda p, bg: min(1.0, max(0.0, (hsv(p)[1] - 0.25) / 0.2)),  # colored ink only, so the bar's lettering stays cut out
    "afco.png": lambda p, bg: (p[3] / 255) * min(1.0, max(0.0, (lum(p) - 50) / 50)),
}
# Background color to remove for the default rule, when the corners are not transparent.
BACKGROUND = {"umatek.avif": (0, 0, 0), "rallyready.jpg": (244, 240, 202)}


def load(path):
    if path.suffix == ".svg":
        png = subprocess.run(["rsvg-convert", "-w", "1200", str(path)], check=True, capture_output=True).stdout
        from io import BytesIO
        return Image.open(BytesIO(png)).convert("RGBA")
    return Image.open(path).convert("RGBA")


def mono(path):
    im = load(path)
    w, h = im.size
    px = im.load()
    bg_color = BACKGROUND.get(path.name, px[0, 0][:3])
    bg = border_background(im, near(bg_color, 90))
    rule = RULES.get(path.name)
    out = Image.new("RGBA", (w, h), (255, 255, 255, 0))
    opx = out.load()
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            is_bg = bool(bg[y * w + x])
            if rule:
                a = rule(p, is_bg)
            else:
                a = 0.0 if is_bg else p[3] / 255
            opx[x, y] = (255, 255, 255, int(round(255 * a)))
    box = out.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
    if box:
        out = out.crop(box)
    if out.width > 480:
        out = out.resize((480, max(1, round(out.height * 480 / out.width))), Image.LANCZOS)
    return out


def main(names):
    OUT.mkdir(exist_ok=True)
    files = [SRC / n for n in names] if names else sorted(p for p in SRC.iterdir() if p.is_file())
    for path in files:
        target = OUT / (path.stem + ".png")
        mono(path).save(target, optimize=True)
        print(f"{path.name} -> {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main(sys.argv[1:])
