// Pulls the team leads, sponsors, and contact details published from the LBR Hub
// and saves them for the build. Runs before `next build` (npm "prebuild").
//
// Output (both gitignored):
//   .hub-content/site-content.json   validated content, image paths made local
//   public/hub-content/              downloaded photos and logos
//
// When the hub is unreachable or sends anything unexpected, this removes any old
// output and exits 0, so the build uses the committed defaults in lib/members.ts,
// lib/sponsors.ts, and lib/site.ts. Set HUB_CONTENT=off to skip the fetch.

import { createHash } from "node:crypto"
import { mkdir, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

const DEFAULT_URL = "https://hub.longhornbajaracing.com/api/public/site-content"
const OUT_DIR = ".hub-content"
const OUT_FILE = join(OUT_DIR, "site-content.json")
const IMG_DIR = join("public", "hub-content")
const PUBLIC_PREFIX = "/hub-content/"

const TIMEOUT_MS = 15_000
const MAX_JSON_BYTES = 1024 * 1024
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_ENTRIES = 200
const TIERS = ["title", "gold", "bronze", "general", "partner"]
const IMAGE_NAME = /^[A-Za-z0-9_-]{1,128}\.(webp|png|jpg|jpeg|avif|svg)$/

class Invalid extends Error {}

function fail(message) {
  throw new Invalid(message)
}

function text(value, field, max, { optional = false } = {}) {
  if (optional && (value === null || value === undefined || value === "")) return null
  if (typeof value !== "string") fail(`${field} must be a string`)
  const v = value.trim()
  if (!v || v.length > max) fail(`${field} is empty or too long`)
  if (/[\u0000-\u001f\u007f]/.test(v)) fail(`${field} has control characters`)
  return v
}

function webUrl(value, field, { optional = false } = {}) {
  const v = text(value, field, 2000, { optional })
  if (v === null) return null
  let u
  try {
    u = new URL(v)
  } catch {
    fail(`${field} is not a URL`)
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") fail(`${field} must be http(s)`)
  return v
}

function email(value) {
  const v = text(value, "contact.email", 200)
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v)) fail("contact.email is not an email")
  return v
}

/** Validates the published document. Throws Invalid on anything unexpected. */
function parse(doc) {
  if (!doc || typeof doc !== "object") fail("not an object")
  if (doc.schema !== 1) fail(`unsupported schema ${doc.schema}`)
  if (!Number.isInteger(doc.version) || doc.version < 1) fail("bad version")
  const c = doc.contact
  if (!c || typeof c !== "object") fail("missing contact")
  const contact = {
    email: email(c.email),
    applyUrl: webUrl(c.applyUrl, "contact.applyUrl"),
    sponsorPacketUrl: webUrl(c.sponsorPacketUrl, "contact.sponsorPacketUrl"),
    instagramUrl: webUrl(c.instagramUrl, "contact.instagramUrl", { optional: true }),
    linkedinUrl: webUrl(c.linkedinUrl, "contact.linkedinUrl", { optional: true }),
    githubUrl: webUrl(c.githubUrl, "contact.githubUrl", { optional: true }),
  }

  if (!Array.isArray(doc.leads) || doc.leads.length === 0 || doc.leads.length > MAX_ENTRIES) fail("leads must be a non-empty list")
  const leads = doc.leads.map((l, i) => {
    if (!l || typeof l !== "object") fail(`leads[${i}] is not an object`)
    const focus = l.focus == null || l.focus === "" ? null : text(l.focus, `leads[${i}].focus`, 20)
    if (focus !== null && !/^\d{1,3}% \d{1,3}%$/.test(focus)) fail(`leads[${i}].focus must look like "50% 30%"`)
    return {
      name: text(l.name, `leads[${i}].name`, 100),
      role: text(l.role, `leads[${i}].role`, 150),
      image: l.image == null ? null : webUrl(l.image, `leads[${i}].image`),
      focus,
      leadership: l.leadership === true,
    }
  })

  if (!Array.isArray(doc.sponsors) || doc.sponsors.length === 0 || doc.sponsors.length > MAX_ENTRIES) fail("sponsors must be a non-empty list")
  const sponsors = doc.sponsors.map((s, i) => {
    if (!s || typeof s !== "object") fail(`sponsors[${i}] is not an object`)
    if (!TIERS.includes(s.tier)) fail(`sponsors[${i}].tier is unknown`)
    if (typeof s.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(s.color)) fail(`sponsors[${i}].color must be #rrggbb`)
    return {
      name: text(s.name, `sponsors[${i}].name`, 120),
      tier: s.tier,
      url: webUrl(s.url, `sponsors[${i}].url`, { optional: true }),
      color: s.color.toLowerCase(),
      logo: webUrl(s.logo, `sponsors[${i}].logo`),
      logoMono: s.logoMono == null ? null : webUrl(s.logoMono, `sponsors[${i}].logoMono`),
      invert: s.invert === true,
    }
  })
  return { version: doc.version, publishedAt: typeof doc.publishedAt === "string" ? doc.publishedAt : null, contact, leads, sponsors }
}

async function fetchCapped(url, max) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "error", headers: { accept: "*/*" } })
  if (!res.ok) fail(`${url} answered ${res.status}`)
  const declared = Number(res.headers.get("content-length") || 0)
  if (declared > max) fail(`${url} is too large`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > max) fail(`${url} is too large`)
  return buf
}

/** Checks the file really is the image type its name says. */
function checkImage(name, buf) {
  const ext = name.split(".").pop()
  const hex = buf.subarray(0, 12).toString("hex")
  const ok = {
    png: hex.startsWith("89504e470d0a1a0a"),
    jpg: hex.startsWith("ffd8ff"),
    jpeg: hex.startsWith("ffd8ff"),
    webp: buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP",
    avif: buf.subarray(4, 12).toString("latin1").startsWith("ftyp"),
    svg: true,
  }[ext]
  if (!ok) fail(`${name} is not a valid ${ext}`)
  if (ext === "svg") {
    // These files are served from the site's own origin, so an SVG opened directly
    // could run script. Refuse anything that can.
    const s = buf.toString("utf8")
    if (!/<svg[\s>]/i.test(s)) fail(`${name} is not an SVG`)
    if (/<script|<foreignObject|\son[a-z]+\s*=|javascript:|<iframe|<embed|<object/i.test(s)) fail(`${name} has active content`)
  }
}

async function main() {
  await rm(OUT_DIR, { recursive: true, force: true })
  await rm(IMG_DIR, { recursive: true, force: true })
  if (process.env.HUB_CONTENT === "off") {
    console.log("[hub-content] HUB_CONTENT=off: using the committed defaults")
    return
  }
  const source = new URL(process.env.HUB_CONTENT_URL || DEFAULT_URL)
  const raw = await fetchCapped(source, MAX_JSON_BYTES)
  let doc
  try {
    doc = JSON.parse(raw.toString("utf8"))
  } catch {
    fail("response is not JSON")
  }
  const content = parse(doc)

  // Download every image into a temporary folder, then swap it in.
  const tmp = `${IMG_DIR}.tmp-${process.pid}`
  await rm(tmp, { recursive: true, force: true })
  await mkdir(tmp, { recursive: true })
  const saved = new Map()
  async function localize(href) {
    if (href === null) return null
    if (saved.has(href)) return saved.get(href)
    const u = new URL(href)
    if (u.origin !== source.origin) fail(`${href} is not on the hub's origin`)
    const name = decodeURIComponent(u.pathname.split("/").pop() || "")
    if (!IMAGE_NAME.test(name)) fail(`${href} has an unexpected file name`)
    const buf = await fetchCapped(u, MAX_IMAGE_BYTES)
    checkImage(name, buf)
    // Hub files are named by the SHA-256 of their bytes. Anything else gets that
    // hash as a prefix, so two different files can never collide.
    const hash = createHash("sha256").update(buf).digest("hex")
    const local = name.split(".")[0] === hash ? name : `${hash.slice(0, 16)}-${name}`
    await writeFile(join(tmp, local), buf)
    saved.set(href, PUBLIC_PREFIX + local)
    return PUBLIC_PREFIX + local
  }
  try {
    for (const l of content.leads) l.image = await localize(l.image)
    for (const s of content.sponsors) {
      s.logo = await localize(s.logo)
      s.logoMono = await localize(s.logoMono)
    }
  } catch (err) {
    await rm(tmp, { recursive: true, force: true })
    throw err
  }
  await rename(tmp, IMG_DIR)
  await mkdir(OUT_DIR, { recursive: true })
  await writeFile(OUT_FILE, JSON.stringify(content, null, 2) + "\n")
  console.log(`[hub-content] using hub publish #${content.version}: ${content.leads.length} leads, ${content.sponsors.length} sponsors, ${saved.size} images`)
}

try {
  await main()
} catch (err) {
  const why = err instanceof Invalid ? err.message : err?.cause?.code || err?.cause?.message || err?.message || String(err)
  console.warn(`[hub-content] WARNING: not using hub content (${why}). Building with the committed defaults.`)
  await rm(OUT_DIR, { recursive: true, force: true })
  await rm(IMG_DIR, { recursive: true, force: true })
}
