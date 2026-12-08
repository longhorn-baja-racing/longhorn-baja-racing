// Re-renders the side and front elevations in public/car/ from
// public/models/car.glb and writes the measured geometry to lib/car-geometry.json,
// which lib/car-specs.ts turns into the dimensions shown on the page.
// Run after the car model changes: npm run car-drawings
import { chromium } from "@playwright/test"
import { createServer } from "node:http"
import { readFile, writeFile } from "node:fs/promises"
import { extname, resolve } from "node:path"

const root = resolve(".")
// Keep these windows in step with drawingFrames in lib/car-specs.ts.
const views = [
  { view: "side", width: 1824, height: 1370, frame: [-1.4, 1.45, -0.42, 1.72] },
  { view: "front", width: 1216, height: 1370, frame: [-0.95, 0.95, -0.42, 1.72] },
]

const types = { ".html": "text/html", ".js": "text/javascript", ".glb": "model/gltf-binary" }
const files = (path) => {
  if (path === "/") return resolve(root, "scripts/car-drawings/page.html")
  if (path === "/car.glb") return resolve(root, "public/models/car.glb")
  if (path.startsWith("/three/")) return resolve(root, "node_modules/three", path.slice("/three/".length))
  return null
}
const server = createServer(async (request, response) => {
  const file = files(new URL(request.url, "http://localhost").pathname)
  try {
    if (!file) throw new Error("not found")
    const data = await readFile(file)
    response.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" }).end(data)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise((done) => server.listen(0, "127.0.0.1", done))
const { port } = server.address()

// Software WebGL is fine for a one-off render.
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] })
let geometry
try {
  for (const v of views) {
    const page = await browser.newPage({ viewport: { width: v.width, height: v.height } })
    await page.goto(`http://127.0.0.1:${port}/?view=${v.view}&w=${v.width}&h=${v.height}&frame=${v.frame.join(",")}`)
    await page.waitForFunction(() => window.result, null, { timeout: 180000 })
    const result = await page.evaluate(() => window.result)
    await writeFile(resolve(root, `public/car/${v.view}.webp`), Buffer.from(result.webp.split(",")[1], "base64"))
    geometry = result.geometry
    await page.close()
    console.log(`public/car/${v.view}.webp`)
  }
} finally {
  await browser.close()
  server.close()
}
await writeFile(resolve(root, "lib/car-geometry.json"), JSON.stringify(geometry, null, 2) + "\n")
console.log("lib/car-geometry.json", JSON.stringify(geometry))
