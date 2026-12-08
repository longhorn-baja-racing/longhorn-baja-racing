import type { GroupKey, V } from "./car"

/*
  Camera "shots" the scroll director blends between. Each DOM element with a
  data-shot attribute anchors one shot at its vertical center; the car moves to
  that shot as the element reaches the middle of the screen.
*/

export type Shot = {
  /** Camera position relative to the look-at target, m. Blended in spherical coordinates. */
  cam: V
  /** Look-at target, relative to the car's center. */
  target: V
  /** 0 = assembled, 1 = fully apart. */
  explode: number
  /** The whole car's attitude (x roll, y yaw, z pitch), radians: it turns in zero g as you scroll. */
  tilt: V
  /** Groups to examine; null lights the whole car. */
  focus: readonly GroupKey[] | null
  /** Pieces to label, by id ("fl.shock"). At most three. */
  callouts?: readonly string[]
  /** Where the car sits on screen: centered, or beside the chapter copy. */
  layout: "center" | "side"
}

const corners: GroupKey[] = ["fl", "fr", "rl", "rr", "steer"]

export const shots: Record<string, Shot> = {
  // Floating whole, three-quarter front.
  float: { cam: [2.9, 0.9, 3.15], target: [0.1, -0.05, 0], explode: 0, tilt: [0, 0, 0], focus: null, layout: "center" },
  // Drifting apart, turning to show its side.
  apart: { cam: [4.3, 2.0, 4.6], target: [0, 0, 0], explode: 1, tilt: [0.1, 0.55, -0.12], focus: null, layout: "side" },
  chassis: { cam: [3.6, 3.1, -3.2], target: [0, 0.05, 0], explode: 0.9, tilt: [0.18, 0.2, -0.08], focus: ["chassis", "skid"], callouts: ["chassis.frame", "skid.plate"], layout: "side" },
  powertrain: { cam: [-3.1, 1.7, -3.2], target: [-0.45, 0, 0], explode: 1, tilt: [-0.08, 0.35, 0.12], focus: ["powertrain"], callouts: ["powertrain.engine", "powertrain.cvt-case"], layout: "side" },
  dynamics: { cam: [3.0, 0.9, 3.2], target: [0.55, -0.2, 0.35], explode: 1, tilt: [0.12, -0.25, -0.05], focus: corners, callouts: ["fl.shock", "fl.upper-arm", "rl.trailing-arm"], layout: "side" },
  ergonomics: { cam: [2.5, 2.6, 2.3], target: [0.1, 0.2, 0], explode: 0.95, tilt: [0.05, 0.15, -0.1], focus: ["ergonomics", "steer"], callouts: ["ergonomics.seat", "steer.wheel", "ergonomics.brake-pedals"], layout: "side" },
  electronics: { cam: [-3.0, 1.9, 2.4], target: [-0.45, 0.55, 0], explode: 0.8, tilt: [0, -0.2, 0.06], focus: ["electronics"], callouts: ["electronics.brake-light"], layout: "side" },
  // Back together, rear three-quarter, before the page turns light.
  together: { cam: [-3.0, 1.05, 3.1], target: [-0.05, -0.05, 0], explode: 0, tilt: [0, 0, 0], focus: null, layout: "center" },
}
