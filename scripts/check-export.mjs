import assert from "node:assert/strict"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"

// Run after npm run build; checks the actual GitHub Pages export.
const pages = ["", "merch", "calendar"]
// Former standalone pages that now forward to a section of the one-page home.
const moved = { about: "about", subteams: "subteams", members: "members", sponsors: "sponsors", contact: "contact" }
const sections = ["about", "subteams", "members", "sponsors", "merch", "calendar", "contact"]

const read = (route) => readFileSync(join("out", route, "index.html"), "utf8")
const titles = new Set()

function checkLocalLinks(route, html) {
  for (const [, href] of html.matchAll(/(?:href|src|srcSet)="(\/[^"]*)"/g)) {
    if (href.startsWith("//")) continue
    const pathname = decodeURIComponent(href.split(/[?#]/)[0])
    const file = join("out", pathname)
    assert.ok(existsSync(file), route + ": missing asset or link " + pathname)
    if (statSync(file).isDirectory()) assert.ok(existsSync(join(file, "index.html")), pathname)
  }
}

for (const route of pages) {
  const html = read(route)
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, route + ": one page heading")
  const title = html.match(/<title>(.*?)<\/title>/)?.[1]
  assert.ok(title, route + ": title")
  assert.ok(!titles.has(title), route + ": unique title")
  titles.add(title)
  const canonical = "https://longhornbajaracing.com/" + (route ? route + "/" : "")
  assert.ok(html.includes('rel="canonical" href="' + canonical + '"'), route + ": canonical")
  assert.ok(!html.includes("noindex"), route + ": indexable")
  // The home page loads the agenda only on request; the calendar page embeds it.
  assert.equal((html.match(/<iframe[ >]/g) || []).length, route === "calendar" ? 1 : 0, route + ": iframes")
  // Link previews (Discord, iMessage, Slack) read og:image, and a page's own
  // openGraph replaces the site-wide one, so every page must list the image.
  const shareImage = html.match(/<meta property="og:image" content="https:\/\/longhornbajaracing\.com(\/[^"]+)"/)?.[1]
  assert.ok(shareImage && existsSync(join("out", shareImage)), route + ": og:image " + shareImage)
  assert.ok(html.includes('<meta property="og:image:width" content="1200"/>') && html.includes('<meta property="og:image:height" content="630"/>'), route + ": og:image is 1200x630")
  checkLocalLinks(route, html)
}

const home = read("")
for (const id of sections) assert.ok(home.includes('id="' + id + '"'), "home: #" + id + " section")
for (const id of ["powertrain", "dynamics", "chassis", "ergonomics", "simval", "manufacturing", "electronics", "software", "media", "business"]) {
  assert.ok(home.includes('id="' + id + '"'), "home: card for " + id)
}
for (const shot of ["float", "apart", "chassis", "powertrain", "dynamics", "ergonomics", "electronics", "together"]) {
  assert.ok(home.includes('data-shot="' + shot + '"'), "home: 3D shot " + shot)
}

for (const [route, section] of Object.entries(moved)) {
  const html = read(route)
  assert.ok(html.includes('http-equiv="refresh" content="0; url=/#' + section + '"'), route + ": forwards to /#" + section)
  assert.ok(html.includes('content="noindex, follow"'), route + ": not indexed")
  assert.ok(html.includes('rel="canonical" href="https://longhornbajaracing.com/"'), route + ": canonical home")
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, route + ": one page heading")
  checkLocalLinks(route, html)
}

const sitemap = readFileSync("out/sitemap.xml", "utf8")
for (const route of pages) assert.ok(sitemap.includes("<loc>https://longhornbajaracing.com/" + (route ? route + "/" : "") + "</loc>"), "sitemap: " + route)
for (const route of Object.keys(moved)) assert.ok(!sitemap.includes("/" + route + "/<"), "sitemap omits " + route)

const calendar = read("calendar")
assert.match(calendar, /src=longhornbaja%40gmail.com/)
assert.match(calendar, /ctz=America%2FChicago/)
assert.match(calendar, /mode=AGENDA/)
assert.match(calendar, /loading="lazy"/)

// three.js must stay out of the HTML's initial scripts (it loads on idle).
const chunks = join("out", "_next", "static", "chunks")
const threeChunk = readdirSync(chunks).find((f) => f.endsWith(".js") && readFileSync(join(chunks, f), "utf8").includes("WebGLRenderer"))
assert.ok(threeChunk, "three.js chunk exists")
assert.ok(!home.includes(threeChunk), "three.js is not render-blocking")

assert.ok(statSync("public/baja-team-photo-mobile.webp").size < 150000)
assert.ok(statSync("public/baja-team-photo.webp").size < 500000)
assert.ok(statSync("public/baja-action-mobile.webp").size < 150000)
assert.ok(statSync("public/baja-action.webp").size < 350000)
assert.ok(statSync("public/og-car.jpg").size < 300000, "share image stays small enough for link previews")
assert.ok(statSync("public/car/side.webp").size < 200000, "side elevation drawing stays small")
assert.ok(statSync("public/car/front.webp").size < 150000, "front elevation drawing stays small")
// The 3D model: the build writes a gzipped copy that must match the plain one.
assert.ok(statSync("out/models/car.glb").size < 1100000, "3D model stays under 1.1 MB")
assert.ok(gunzipSync(readFileSync("out/models/car.glb.gz")).equals(readFileSync("out/models/car.glb")), "gzipped model matches car.glb")
assert.ok(statSync("out/models/car.glb.gz").size < 800000, "gzipped 3D model stays under 800 KB")
// The hero film autoplays on every visit: keep it light.
assert.ok(statSync("public/film/car.mp4").size < 7000000, "hero film stays under 7 MB")
assert.ok(statSync("public/film/car-portrait.mp4").size < 5000000, "phone hero film stays under 5 MB")
assert.ok(statSync("public/film/car.av1.mp4").size < 5000000, "AV1 hero film stays under 5 MB")
assert.ok(statSync("public/film/car-portrait.av1.mp4").size < 3500000, "AV1 phone film stays under 3.5 MB")
assert.ok(statSync("public/film/poster.webp").size < 200000, "film poster stays small")
assert.ok(statSync("public/film/poster-portrait.webp").size < 150000, "phone film poster stays small")
for (const f of readdirSync("public/car/stills")) {
  const big = /^car-(fl-34|rl)\.webp$/.test(f)
  assert.ok(statSync(`public/car/stills/${f}`).size < (big ? 260000 : 120000), `studio still ${f} stays small`)
}
console.log("Passed: 3 pages, 5 forwarding pages, sections, metadata, local links/assets, sitemap, calendar, lazy 3D, share images, image, model, still, and film budgets.")
