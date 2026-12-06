import type { GroupKey, V } from "./car"

/*
  Camera "shots" the scroll director blends between. Each DOM element with a
  data-shot attribute anchors one shot at its vertical center; the car moves to
  that shot as the element reaches the middle of the screen.
*/

export type Shot = {
  /** Camera position and look-at target. Blended in spherical coordinates around the target. */
  cam: V
  target: V
  /** 0 = assembled, 1 = fully exploded. */
  explode: number
  /** Groups to spotlight; null lights the whole car without outlines. */
  focus: readonly GroupKey[] | null
  /** Blend toward the hidden-line "digital twin" view. */
  xray: number
  /** Wheel spin and terrain flow speed. */
  drive: number
  /** Where the car sits on screen: "hero" layout or beside step copy. */
  layout: "hero" | "side"
  /** Callout label for the spotlighted part. */
  label?: string
}

const corners: GroupKey[] = ["fl", "fr", "rl", "rr", "steer"]
const all = null

export const shots: Record<string, Shot> = {
  hero: { cam: [3.13, 1.38, 3.39], target: [0.06, 0.69, 0], explode: 0, focus: all, xray: 0, drive: 0, layout: "hero" },
  overview: { cam: [4.25, 2.88, 4.48], target: [-0.06, 0.98, 0], explode: 1, focus: all, xray: 0, drive: 0, layout: "side" },
  powertrain: { cam: [-3.04, 1.86, -3.52], target: [-0.63, 0.71, 0], explode: 0.45, focus: ["powertrain"], xray: 0, drive: 0, layout: "side", label: "Engine / CVT / gearbox" },
  dynamics: { cam: [3.44, 0.94, 3.77], target: [0.4, 0.44, 0.11], explode: 0.45, focus: corners, xray: 0, drive: 0, layout: "side", label: "Suspension / steering / brakes" },
  chassis: { cam: [3.33, 3.16, -3.1], target: [0, 0.9, 0], explode: 0.3, focus: ["chassis", "skid"], xray: 0, drive: 0, layout: "side", label: "Frame" },
  ergonomics: { cam: [2.47, 2.82, 2.36], target: [0.11, 0.8, 0], explode: 0.45, focus: ["ergonomics"], xray: 0, drive: 0, layout: "side", label: "Seat / controls / firewall" },
  simval: { cam: [3.74, 2.13, 3.79], target: [0.17, 0.69, 0], explode: 0.3, focus: ["chassis", ...corners], xray: 0.6, drive: 0, layout: "side" },
  manufacturing: { cam: [-4.02, 2.7, 3.68], target: [-0.06, 0.8, 0], explode: 0.4, focus: ["chassis", "skid", "rl", "rr"], xray: 0, drive: 0, layout: "side", label: "Machined and welded parts" },
  electronics: { cam: [2.76, 2.48, -3.07], target: [0.17, 0.98, -0.06], explode: 0.45, focus: ["electronics"], xray: 0, drive: 0, layout: "side", label: "Brake light / kill switches" },
  software: { cam: [-3.45, 2.42, 3.51], target: [0, 0.8, 0], explode: 0.2, focus: all, xray: 1, drive: 0, layout: "side" },
  media: { cam: [3.79, 0.71, 2.47], target: [0.11, 0.63, 0], explode: 0, focus: ["bodyL", "bodyR"], xray: 0, drive: 0.55, layout: "side", label: "Team livery" },
  business: { cam: [0.69, 5.86, 1.03], target: [0, 0.46, 0], explode: 0.15, focus: all, xray: 0.55, drive: 0, layout: "side" },
}
