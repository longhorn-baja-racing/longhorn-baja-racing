// Dimensions of the 2026-27 car, measured from the team's SolidWorks assembly
// (public/models/car.glb, the same model as the 3D view). `npm run car-drawings`
// measures the model into car-geometry.json and re-renders the elevations in
// public/car/; run it whenever the model changes.
//
// Coordinates are meters in the model's frame: x forward, y up, z to the car's
// left, ground at y = 0. Wheel centers are the wheel pivot nodes; overall sizes
// come from the model's bounding box.
import geometry from "./car-geometry.json"

export const carGeometry = geometry as {
  wheels: Record<"fl" | "fr" | "rl" | "rr", [number, number, number]>
  min: [number, number, number]
  max: [number, number, number]
  tireDiameter: number
}

/**
 * World-space window each elevation is rendered with: [left, right, bottom, top].
 * Side view looks at the car's left side (screen x = model x); front view looks
 * from ahead of the car (screen x = -model z). Keep these in step with
 * scripts/car-drawings/render.mjs.
 */
export const drawingFrames = {
  side: [-1.4, 1.45, -0.42, 1.72],
  front: [-0.95, 0.95, -0.42, 1.72],
} as const

const g = carGeometry
const avg = (a: number, b: number) => (a + b) / 2

export const carDims = {
  wheelbase: avg(g.wheels.fl[0], g.wheels.fr[0]) - avg(g.wheels.rl[0], g.wheels.rr[0]),
  frontTrack: g.wheels.fl[2] - g.wheels.fr[2],
  rearTrack: g.wheels.rl[2] - g.wheels.rr[2],
  length: g.max[0] - g.min[0],
  width: g.max[2] - g.min[2],
  height: g.max[1] - g.min[1],
  tire: g.tireDiameter,
}

export const inches = (m: number) => `${(m / 0.0254).toFixed(1)} in`
export const millimeters = (m: number) => `${Math.round(m * 1000).toLocaleString("en-US")} mm`

export const specRows: { label: string; value: number }[] = [
  { label: "Wheelbase", value: carDims.wheelbase },
  { label: "Front track", value: carDims.frontTrack },
  { label: "Rear track", value: carDims.rearTrack },
  { label: "Overall length", value: carDims.length },
  { label: "Overall width", value: carDims.width },
  { label: "Overall height", value: carDims.height },
  { label: "Tire diameter", value: carDims.tire },
]
