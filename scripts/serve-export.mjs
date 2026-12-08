import { createServer } from "node:http"
import { readFile, stat } from "node:fs/promises"
import { resolve, sep, extname } from "node:path"

// Serves out/ like GitHub Pages does where it matters to the page: the right
// content types, and byte ranges, which browsers need to seek in a video.
const root = resolve("out")
const types = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain",
  ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".avif": "image/avif", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".mp4": "video/mp4", ".glb": "model/gltf-binary", ".gz": "application/gzip", ".xml": "application/xml",
}
createServer(async (request, response) => {
  try {
    let file = resolve(root, "." + decodeURIComponent(new URL(request.url, "http://localhost").pathname))
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end()
      return
    }
    if ((await stat(file)).isDirectory()) file = resolve(file, "index.html")
    const content = await readFile(file)
    const headers = { "Content-Type": types[extname(file)] || "application/octet-stream", "Accept-Ranges": "bytes" }
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? "")
    if (range && (range[1] || range[2])) {
      const size = content.length
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
      if (start >= size || start > end) {
        response.writeHead(416, { "Content-Range": `bytes */${size}` }).end()
        return
      }
      response.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${size}` }).end(content.subarray(start, end + 1))
      return
    }
    response.writeHead(200, headers).end(content)
  } catch {
    response.writeHead(404).end("Not found")
  }
}).listen(4173, "127.0.0.1", () => console.log("Serving production export on port 4173"))
