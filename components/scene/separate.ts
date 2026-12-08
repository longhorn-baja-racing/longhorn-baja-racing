import * as THREE from "three"

/*
  Keeps the exploded car from passing parts through each other.

  Each piece's surface is sampled into a cloud of points (in the piece's own
  space). Pieces are then placed one at a time, the frame first and the biggest
  parts next, into a voxel grid of the space already taken. A piece whose
  exploded pose lands in taken space gets its path bent (up, outward, or down)
  or lengthened until it is clear; if nothing is clear, the least crowded option
  wins. The check runs at each explode amount the shots use (out-of-focus
  pieces sit at 0.92, the default is 1, focused ones go to 1.15).

  Runs once after the car is first on screen, one piece per step, so the engine
  can spread it over idle time instead of holding up the first frame.
*/

/** One piece's explode path, as the engine plans it. */
export type Path = {
  object: THREE.Object3D
  base: THREE.Vector3
  baseQ: THREE.Quaternion
  dir: THREE.Vector3
  dist: number
  axis: THREE.Vector3
  angle: number
  /** The frame: never moves, everything else is placed around it. */
  fixed: boolean
  /** Wheels and tires slide along their axle; keep them close to it. */
  axle: boolean
  /** Placement priority: larger goes first. */
  weight: number
}

const VOXEL = 0.035
const LEVELS = [0.92, 1, 1.15]
const SPACING = 0.025
const MAX_POINTS = 2000
const SCALES = [1, 1.15, 1.3, 1.5, 1.75, 2]

const OFF = 2048
const vkey = (x: number, y: number, z: number) => ((x + OFF) * 4096 + (y + OFF)) * 4096 + (z + OFF)

/** Points spread evenly over a piece's triangles, in the piece's local space. */
export function samplePiece(object: THREE.Object3D, rand: () => number): Float32Array {
  object.updateMatrixWorld(true)
  const inv = object.matrixWorld.clone().invert()
  const tris: number[] = []
  const m = new THREE.Matrix4()
  const a = new THREE.Vector3()
  object.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute | undefined
    if (!pos) return
    m.multiplyMatrices(inv, mesh.matrixWorld)
    const index = mesh.geometry.getIndex()
    const n = index ? index.count : pos.count
    for (let i = 0; i < n; i++) {
      a.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(m)
      tris.push(a.x, a.y, a.z)
    }
  })
  const count = Math.floor(tris.length / 9)
  if (!count) return new Float32Array(0)
  const cum = new Float64Array(count)
  const e1 = new THREE.Vector3()
  const e2 = new THREE.Vector3()
  let total = 0
  for (let t = 0; t < count; t++) {
    const o = t * 9
    e1.set(tris[o + 3] - tris[o], tris[o + 4] - tris[o + 1], tris[o + 5] - tris[o + 2])
    e2.set(tris[o + 6] - tris[o], tris[o + 7] - tris[o + 1], tris[o + 8] - tris[o + 2])
    total += e1.cross(e2).length() / 2
    cum[t] = total
  }
  const n = Math.max(40, Math.min(MAX_POINTS, Math.round(total / (SPACING * SPACING))))
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const r = rand() * total
    let lo = 0
    let hi = count - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cum[mid] < r) lo = mid + 1
      else hi = mid
    }
    let u = rand()
    let v = rand()
    if (u + v > 1) {
      u = 1 - u
      v = 1 - v
    }
    const o = lo * 9
    for (let k = 0; k < 3; k++) out[i * 3 + k] = tris[o + k] + u * (tris[o + 3 + k] - tris[o + k]) + v * (tris[o + 6 + k] - tris[o + k])
  }
  return out
}

/**
 * Adjusts each path's `dir` and `dist` in place so that, at every explode level,
 * no two pieces share space. Yields after each piece; `sample(i)` gives piece i's
 * surface points (see samplePiece) and is called once per piece, when it is placed.
 */
export function* separate(paths: Path[], sample: (i: number) => Float32Array, center: THREE.Vector3): Generator<void, void> {
  const grids = LEVELS.map(() => new Set<number>())
  const q = new THREE.Quaternion()
  const qa = new THREE.Quaternion()
  const e = new Float64Array(9)
  const rot = new THREE.Matrix3()
  const up = new THREE.Vector3(0, 1, 0)
  const centroid = new THREE.Vector3()

  // Voxelizes one piece at one level; calls `visit` with each voxel's integer coordinates.
  const each = (path: Path, pts: Float32Array, dir: THREE.Vector3, dist: number, p: number, visit: (x: number, y: number, z: number) => boolean) => {
    qa.setFromAxisAngle(path.axis, path.angle * p)
    q.copy(qa).multiply(path.baseQ)
    rot.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q))
    e.set(rot.elements)
    const ox = path.base.x + dir.x * dist * p
    const oy = path.base.y + dir.y * dist * p
    const oz = path.base.z + dir.z * dist * p
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i], y = pts[i + 1], z = pts[i + 2]
      const wx = e[0] * x + e[3] * y + e[6] * z + ox
      const wy = e[1] * x + e[4] * y + e[7] * z + oy
      const wz = e[2] * x + e[5] * y + e[8] * z + oz
      if (visit(Math.floor(wx / VOXEL), Math.floor(wy / VOXEL), Math.floor(wz / VOXEL))) return
    }
  }

  const stamp = (path: Path, pts: Float32Array) => {
    LEVELS.forEach((p, li) => {
      const g = grids[li]
      // One voxel of padding around every placed piece keeps a visible gap.
      each(path, pts, path.dir, path.dist, p, (x, y, z) => {
        g.add(vkey(x, y, z))
        g.add(vkey(x + 1, y, z)); g.add(vkey(x - 1, y, z))
        g.add(vkey(x, y + 1, z)); g.add(vkey(x, y - 1, z))
        g.add(vkey(x, y, z + 1)); g.add(vkey(x, y, z - 1))
        return false
      })
    })
  }

  const hits = (path: Path, pts: Float32Array, dir: THREE.Vector3, dist: number, limit: number) => {
    let n = 0
    for (let li = 0; li < LEVELS.length && n <= limit; li++) {
      const g = grids[li]
      each(path, pts, dir, dist, LEVELS[li], (x, y, z) => {
        if (g.has(vkey(x, y, z))) n++
        return n > limit
      })
    }
    return n
  }

  const order = paths.map((_, i) => i).sort((a, b) => Number(paths[b].fixed) - Number(paths[a].fixed) || paths[b].weight - paths[a].weight)
  for (const i of order) {
    yield
    const path = paths[i]
    const pts = sample(i)
    if (path.fixed || !pts.length) {
      stamp(path, pts)
      continue
    }
    // Candidate directions: as planned, then bent up, outward, down, or steeply up.
    centroid.set(0, 0, 0)
    for (let k = 0; k < pts.length; k += 3) {
      centroid.x += pts[k]
      centroid.y += pts[k + 1]
      centroid.z += pts[k + 2]
    }
    centroid.multiplyScalar(3 / pts.length).applyQuaternion(path.baseQ).add(path.base)
    const away = centroid.sub(center).normalize()
    const d0 = path.dir.clone()
    const bend = (to: THREE.Vector3, k: number) => d0.clone().addScaledVector(to, k).normalize()
    const dirs = path.axle ? [d0, bend(up, 0.35), bend(up, -0.3)] : [d0, bend(up, 0.6), bend(away, 0.8), bend(up, -0.45), bend(up, 1.4), bend(away, -0.5)]
    // A few stray samples on a contact face are not worth a detour.
    const allow = Math.max(1, Math.floor(pts.length * LEVELS.length * 0.004))
    let best = { dir: d0, dist: path.dist, n: Infinity }
    search: for (const s of SCALES) {
      for (const dir of dirs) {
        const n = hits(path, pts, dir, path.dist * s, best.n === Infinity ? 1e9 : best.n)
        if (n < best.n) best = { dir, dist: path.dist * s, n }
        if (n <= allow) break search
      }
    }
    path.dir.copy(best.dir)
    path.dist = best.dist
    stamp(path, pts)
  }
}
