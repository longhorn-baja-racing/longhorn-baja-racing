// Writes out/models/car.glb.gz next to the exported model. GitHub Pages does not
// gzip .glb files, and the meshopt-compressed model still shrinks by about a
// quarter, so the 3D view fetches this copy and unzips it in the browser
// (components/scene/car.ts), falling back to car.glb where it cannot.
import { readFileSync, writeFileSync } from "node:fs"
import { gzipSync } from "node:zlib"

const src = "out/models/car.glb"
const glb = readFileSync(src)
const gz = gzipSync(glb, { level: 9 })
writeFileSync(src + ".gz", gz)
console.log(`${src}.gz: ${(gz.length / 1e6).toFixed(2)} MB (from ${(glb.length / 1e6).toFixed(2)} MB)`)
