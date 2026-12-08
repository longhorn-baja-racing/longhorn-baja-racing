import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import { asset } from "@/lib/site"

/*
  The car is the team's 2026-27 SolidWorks assembly, simplified to about 95k
  triangles and stored in public/models/car.glb (meshopt-compressed).

  The file is laid out for this scene: x forward, y up, ground at y = 0, origin
  midway between the axles, in meters. The root holds one node per group key
  (the systems the subteams own). Each group's children are its PIECES: real
  parts or small sub-assemblies (an upper control arm, the engine, a side
  panel), each with its origin at its own center so it can tumble in place.
  Every piece carries glTF extras: `piece` ("fl.upper-arm"), a plain `label`
  taken from the CAD ("Upper control arm"), `size` (bounding box, m), and
  `mass` (surface area, a stand-in for weight). Wheels and tires sit on pivots
  named "<corner>-wheel" and "<corner>-tire" whose local z is the axle.

  Materials are named by key and colored here, so the livery can change
  without re-exporting the model.
*/

export type V = [number, number, number]

export const groupKeys = ["chassis", "skid", "bodyL", "bodyR", "powertrain", "ergonomics", "electronics", "steer", "fl", "fr", "rl", "rr"] as const
export type GroupKey = (typeof groupKeys)[number]

/** The general direction each group drifts when the car comes apart. */
export const groupDrift: Record<GroupKey, V> = {
  chassis: [0, 0.1, 0],
  skid: [0, -1, 0],
  bodyL: [0, 0.1, 1],
  bodyR: [0, 0.1, -1],
  powertrain: [-1, 0.35, 0],
  ergonomics: [0.15, 1, 0],
  electronics: [-0.4, 1, 0],
  steer: [1, 0.2, 0],
  fl: [0.6, 0, 1],
  fr: [0.6, 0, -1],
  rl: [-0.6, 0, 1],
  rr: [-0.6, 0, -1],
}

/** Burnt orange (UT). */
export const BURNT_ORANGE = 0xbf5700

const palette: Record<string, THREE.MeshStandardMaterialParameters> = {
  panel: { color: BURNT_ORANGE, metalness: 0.15, roughness: 0.38 },
  frame: { color: 0x26282c, metalness: 0.5, roughness: 0.4 },
  skid: { color: 0x3a3e43, metalness: 0.3, roughness: 0.85 },
  sheet: { color: 0x33373c, metalness: 0.35, roughness: 0.8 },
  rubber: { color: 0x151515, roughness: 0.95 },
  wheel: { color: 0x2a2c30, metalness: 0.6, roughness: 0.38 },
  red: { color: 0xc8261e, metalness: 0.3, roughness: 0.4 },
  rotor: { color: 0x8d9196, metalness: 0.9, roughness: 0.22 },
  shock: { color: 0xb4babf, metalness: 0.9, roughness: 0.2 },
  engine: { color: 0x34383d, metalness: 0.6, roughness: 0.45 },
  cvt: { color: 0x26292d, metalness: 0.55, roughness: 0.4 },
  seat: { color: 0x151515, roughness: 0.7 },
  dark: { color: 0x1b1b1c, roughness: 0.85 },
  light: { color: 0x330000, emissive: 0xff2a1a, emissiveIntensity: 1.6 },
  alu: { color: 0xc9cdd2, metalness: 0.8, roughness: 0.34 },
  steel: { color: 0xa9afb5, metalness: 0.9, roughness: 0.28 },
}

/** Materials whose outlines are noise (tread, threads) rather than shape. */
const noEdges = new Set(["rubber", "shock", "steel"])

export type Piece = {
  /** "<group>.<piece>", e.g. "fl.upper-arm"; pivots are "fl.wheel" and "fl.tire". */
  id: string
  group: GroupKey
  label: string
  object: THREE.Object3D
  /** Rest pose, in car space. */
  base: THREE.Vector3
  baseQ: THREE.Quaternion
  /** Bounding-box diagonal, m. */
  size: number
  /** Surface area, m^2: heavier-looking parts move more slowly. */
  mass: number
  /** For wheel and tire pivots: the axle, in car space. */
  axle?: THREE.Vector3
}

export type CarGroup = {
  key: GroupKey
  object: THREE.Group
  materials: { mat: THREE.MeshStandardMaterial; color: THREE.Color; emissive: number }[]
  edges: THREE.LineBasicMaterial
  /** Every outline in the group, hidden while the edges are faded out. */
  lines: THREE.LineSegments[]
}
export type Car = {
  root: THREE.Group
  groups: Record<GroupKey, CarGroup>
  pieces: Piece[]
  byId: Map<string, Piece>
  /** Center of the assembled car, in car space. */
  center: THREE.Vector3
  /** Dim (0) or light (1) a group and light its edges (0-1). */
  shade: (key: GroupKey, lit: number, edges: number) => void
  /**
   * Builds the outline geometry, one mesh per step. The outlines only show on
   * focused groups, so this runs in idle time after the first frame.
   */
  buildEdges: () => Generator<void, void>
  dispose: () => void
}

export const carUrl = () => asset("/models/car.glb")

/**
 * The model's bytes. The build also writes a gzipped copy (static hosts do not
 * compress .glb), which is about a quarter smaller; browsers that can unzip a
 * stream take that one. Anything else, or any failure, gets the plain file.
 */
async function fetchModel(): Promise<ArrayBuffer> {
  if (typeof DecompressionStream !== "undefined") {
    try {
      const res = await fetch(carUrl() + ".gz")
      if (res.ok && res.body) return await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
    } catch {
      // Fall through to the plain file.
    }
  }
  const res = await fetch(carUrl())
  if (!res.ok) throw new Error(`model: ${res.status}`)
  return res.arrayBuffer()
}

export async function loadCar(edgeColor: THREE.ColorRepresentation = 0xff8a2a): Promise<Car> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(await fetchModel(), "")
  const disposables: { dispose: () => void }[] = []
  const root = new THREE.Group()
  const groups = {} as Record<GroupKey, CarGroup>
  const pieces: Piece[] = []
  const outlined: { mesh: THREE.Mesh; group: CarGroup }[] = []
  const loaded = gltf.scene.getObjectByName("car") ?? gltf.scene
  loaded.updateMatrixWorld(true)
  const box = new THREE.Box3()
  const sizeV = new THREE.Vector3()

  for (const key of groupKeys) {
    const object = new THREE.Group()
    object.name = key
    const edges = new THREE.LineBasicMaterial({ color: edgeColor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    disposables.push(edges)
    const group: CarGroup = { key, object, materials: [], edges, lines: [] }
    const source = loaded.getObjectByName(key)
    if (source) {
      // Groups light up one at a time, so each gets its own copy of every material.
      const mats = new Map<string, THREE.MeshStandardMaterial>()
      const matFor = (name: string) => {
        let mat = mats.get(name)
        if (!mat) {
          mat = new THREE.MeshStandardMaterial(palette[name] ?? palette.steel)
          mats.set(name, mat)
          group.materials.push({ mat, color: mat.color.clone(), emissive: mat.emissiveIntensity })
          disposables.push(mat)
        }
        return mat
      }
      for (const child of [...source.children]) {
        object.add(child)
        // three.js drops "." from node names, so read the id from the extras.
        const data = child.userData as { piece?: string; label?: string; size?: number[]; mass?: number }
        const pivot = child.name.match(/^(fl|fr|rl|rr)-(wheel|tire)$/)
        const id = data.piece ?? (pivot ? `${pivot[1]}.${pivot[2]}` : `${key}.${child.name}`)
        box.setFromObject(child).getSize(sizeV)
        const piece: Piece = {
          id,
          group: key,
          label: data.label ?? (pivot ? (pivot[2] === "tire" ? "Tire" : "Wheel and hub") : child.name),
          object: child,
          base: child.position.clone(),
          baseQ: child.quaternion.clone(),
          size: data.size ? Math.hypot(data.size[0], data.size[1], data.size[2]) : sizeV.length(),
          mass: data.mass ?? sizeV.x * sizeV.y + sizeV.y * sizeV.z + sizeV.x * sizeV.z,
        }
        if (pivot) piece.axle = new THREE.Vector3(0, 0, 1).applyQuaternion(child.quaternion).normalize()
        pieces.push(piece)
      }
      object.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (!mesh.isMesh) return
        const name = (mesh.material as THREE.Material).name
        ;(mesh.material as THREE.Material).dispose()
        mesh.material = matFor(name)
        disposables.push(mesh.geometry)
        if (!noEdges.has(name)) outlined.push({ mesh, group })
      })
    }
    root.add(object)
    groups[key] = group
  }

  const center = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3())
  return {
    root,
    groups,
    pieces,
    byId: new Map(pieces.map((p) => [p.id, p])),
    center,
    shade(key, lit, edgeAmount) {
      const g = groups[key]
      const dim = 0.14 + 0.86 * lit
      for (const m of g.materials) {
        m.mat.color.copy(m.color).multiplyScalar(dim)
        m.mat.emissiveIntensity = m.emissive * dim
        m.mat.envMapIntensity = dim
      }
      const opacity = Math.min(1, edgeAmount)
      g.edges.opacity = opacity
      // Fully faded lines still cost a draw call each; hide them instead.
      for (const line of g.lines) line.visible = opacity > 0.004
    },
    *buildEdges() {
      for (const { mesh, group } of outlined) {
        yield
        const e = new THREE.EdgesGeometry(mesh.geometry, 30)
        const line = new THREE.LineSegments(e, group.edges)
        line.visible = group.edges.opacity > 0.004
        group.lines.push(line)
        mesh.add(line)
        disposables.push(e)
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose())
    },
  }
}
