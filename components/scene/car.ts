import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import { asset } from "@/lib/site"

/*
  The car is the team's 2026-27 SolidWorks assembly, simplified to about 120k
  triangles and stored in public/models/car.glb (meshopt-compressed).

  The file is laid out for this scene: x forward, y up, ground at y = 0, origin
  midway between the axles, in meters. The root holds one node per group key;
  each group holds one mesh per material, named "<group>-<material>". Parts that
  turn with a wheel sit under "<corner>-wheel", whose local z is the axle.

  Materials are named by key and colored here, so the livery can change
  without re-exporting the model.
*/

export type V = [number, number, number]

export const groupKeys = ["chassis", "skid", "bodyL", "bodyR", "powertrain", "ergonomics", "electronics", "steer", "fl", "fr", "rl", "rr"] as const
export type GroupKey = (typeof groupKeys)[number]

/** Direction and distance each group travels when the car explodes. */
export const groupSpec: Record<GroupKey, { explode: V }> = {
  chassis: { explode: [0, 0.15, 0] },
  skid: { explode: [0, -0.5, 0] },
  bodyL: { explode: [0, 0.05, 0.85] },
  bodyR: { explode: [0, 0.05, -0.85] },
  powertrain: { explode: [-1.1, 0.4, 0] },
  ergonomics: { explode: [0.1, 1.05, 0] },
  electronics: { explode: [0.3, 0.85, 0] },
  steer: { explode: [0.75, -0.05, 0] },
  fl: { explode: [0.55, 0, 0.9] },
  fr: { explode: [0.55, 0, -0.9] },
  rl: { explode: [-0.55, 0, 0.9] },
  rr: { explode: [-0.55, 0, -0.9] },
}

/** Burnt orange (UT). */
export const BURNT_ORANGE = 0xbf5700

const palette: Record<string, THREE.MeshStandardMaterialParameters> = {
  panel: { color: BURNT_ORANGE, metalness: 0.15, roughness: 0.42 },
  frame: { color: 0x2e3034, metalness: 0.55, roughness: 0.34 },
  skid: { color: 0x3a3e43, metalness: 0.3, roughness: 0.85 },
  sheet: { color: 0x33373c, metalness: 0.35, roughness: 0.8 },
  rubber: { color: 0x151515, roughness: 0.95 },
  wheel: { color: 0x2a2c30, metalness: 0.6, roughness: 0.38 },
  red: { color: 0xc8261e, metalness: 0.3, roughness: 0.4 },
  rotor: { color: 0x8d9196, metalness: 0.9, roughness: 0.22 },
  shock: { color: 0x8e949a, metalness: 0.8, roughness: 0.3 },
  engine: { color: 0x34383d, metalness: 0.6, roughness: 0.45 },
  cvt: { color: 0x26292d, metalness: 0.55, roughness: 0.4 },
  seat: { color: 0x151515, roughness: 0.7 },
  dark: { color: 0x1b1b1c, roughness: 0.85 },
  light: { color: 0x330000, emissive: 0xff2a1a, emissiveIntensity: 1.4 },
  alu: { color: 0xc9cdd2, metalness: 0.8, roughness: 0.34 },
  steel: { color: 0xa9afb5, metalness: 0.9, roughness: 0.28 },
}

/** Materials whose outlines are noise (tread, threads) rather than shape. */
const noEdges = new Set(["rubber", "shock", "steel"])

export type CarGroup = {
  key: GroupKey
  object: THREE.Group
  materials: { mat: THREE.MeshStandardMaterial; color: THREE.Color; emissive: number }[]
  edges: THREE.LineBasicMaterial
  /** Every outline in the group, hidden while the edges are faded out. */
  lines: THREE.LineSegments[]
  wheel?: THREE.Object3D
}
export type Car = {
  root: THREE.Group
  groups: Record<GroupKey, CarGroup>
  /** Where each group's callout points, in car space before the explode offset. */
  anchors: Record<GroupKey, V>
  /** Dim (0) or light (1) a group, light its edges (0-1), and blend toward the x-ray look (0-1). */
  shade: (key: GroupKey, lit: number, edges: number, xray: number) => void
  dispose: () => void
}

export const carUrl = () => asset("/models/car.glb")

export async function loadCar(edgeColor: THREE.ColorRepresentation = 0xff8a2a): Promise<Car> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(carUrl())
  const disposables: { dispose: () => void }[] = []
  const root = new THREE.Group()
  const groups = {} as Record<GroupKey, CarGroup>
  const anchors = {} as Record<GroupKey, V>
  const loaded = gltf.scene.getObjectByName("car") ?? gltf.scene
  const box = new THREE.Box3()
  const center = new THREE.Vector3()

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
      for (const child of [...source.children]) object.add(child)
      object.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (!mesh.isMesh) return
        const name = (mesh.material as THREE.Material).name
        ;(mesh.material as THREE.Material).dispose()
        mesh.material = matFor(name)
        disposables.push(mesh.geometry)
        if (!noEdges.has(name)) {
          const e = new THREE.EdgesGeometry(mesh.geometry, 30)
          const line = new THREE.LineSegments(e, edges)
          line.visible = false
          group.lines.push(line)
          mesh.add(line)
          disposables.push(e)
        }
      })
      group.wheel = object.getObjectByName(`${key}-wheel`)
    }
    // Callouts point at the middle of the group, or at its brake light when it has
    // one (its parts are spread out); corners point at the hub face.
    box.setFromObject(object.getObjectByName(`${key}-light`) ?? object).getCenter(center)
    if (group.wheel) {
      group.wheel.getWorldPosition(center)
      center.z += Math.sign(center.z) * 0.1
    }
    anchors[key] = [center.x, center.y, center.z]
    root.add(object)
    groups[key] = group
  }

  const xrayColor = new THREE.Color(0x0d0c0b)
  const tmp = new THREE.Color()
  return {
    root,
    groups,
    anchors,
    shade(key, lit, edgeAmount, xray) {
      const g = groups[key]
      const dim = 0.16 + 0.84 * lit
      for (const m of g.materials) {
        tmp.copy(m.color).multiplyScalar(dim).lerp(xrayColor, xray * 0.94)
        m.mat.color.copy(tmp)
        m.mat.emissiveIntensity = m.emissive * dim * (1 - xray * 0.8)
        m.mat.envMapIntensity = dim * (1 - xray * 0.9)
      }
      const opacity = Math.min(1, edgeAmount)
      g.edges.opacity = opacity
      // Fully faded lines still cost a draw call each; hide them instead.
      for (const line of g.lines) line.visible = opacity > 0.004
    },
    dispose() {
      disposables.forEach((d) => d.dispose())
    },
  }
}
