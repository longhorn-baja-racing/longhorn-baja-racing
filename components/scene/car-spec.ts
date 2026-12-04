/*
  Geometry of the 3D Baja car, as plain data (no three.js) so it can be checked
  in Node: `npm run test:hub` verifies no two parts clip into each other and
  every part is physically connected to the frame. car.ts turns this into meshes.

  Units are meters. x points forward, y up, z to the driver's left; the ground
  is y = 0. The layout follows the team's 2025-26 car (#185) from its design
  review CAD: a 4130 tube frame with a bent rear roll hoop, a narrow nose box,
  double A-arms and coilovers in front, triangulated trailing arms with camber
  links in back, a Briggs single with a CVT on its left side driving a gearbox
  and CV half shafts, rack-and-pinion steering, and 23 inch tires.

  Every mount is real: an arm or shock ends on the axis of the tube or part it
  bolts to (a "joint"), and anything else that touches must be listed in `allow`.
*/

export type V = [number, number, number]

export const groupKeys = ["chassis", "skid", "bodyL", "bodyR", "powertrain", "ergonomics", "electronics", "steer", "fl", "fr", "rl", "rr"] as const
export type GroupKey = (typeof groupKeys)[number]

export type MatKey =
  | "frame" | "steel" | "alu" | "dark" | "rubber" | "spring" | "shock" | "engine" | "seat"
  | "glow" | "panel" | "tank" | "board" | "harness" | "red" | "rotor" | "cvt" | "light" | "skid" | "sheet"
  | "orange" | "wheel" | "number"

export type Shape =
  /** Solid cylinder (tubes, shafts, discs) between two points. */
  | { kind: "cyl"; a: V; b: V; r: number }
  /** Box with optional rotation (radians, XYZ order) and edges rounded to `round`. */
  | { kind: "box"; c: V; size: V; rot?: V; round?: number }
  | { kind: "sphere"; c: V; r: number }
  /** Ring around `axis` through `c`: major radius R, tube radius r. */
  | { kind: "torus"; c: V; axis: V; R: number; r: number }
  /** Coil spring from a to b; checked as a cylinder of radius r + wire. */
  | { kind: "spring"; a: V; b: V; r: number; wire: number; turns: number }
  /** Thin sheet through points (a fan of triangles from the first point). `outward` picks the visible face. */
  | { kind: "panel"; points: V[]; t: number; map?: "livery" | "livery-flip" | "number"; outward?: V; mat?: MatKey }
  /** Rounded slot extruded along z (CVT cover): circles at a and b in the xy plane. */
  | { kind: "stadium"; a: [number, number]; b: [number, number]; r: number; z0: number; z1: number }
  /** Knobby tire around a wheel axis: squared-off section from rIn to rOut, half-width half. */
  | { kind: "tire"; c: V; axis: V; rIn: number; rOut: number; half: number }
  /** Wheel rim: barrel of radius r and half-width half, with a spoked face on the `face` side. */
  | { kind: "rim"; c: V; axis: V; r: number; half: number; face: 1 | -1 }

export type Part = {
  id: string
  group: GroupKey
  mat: MatKey
  shapes: Shape[]
  /** Spins with the wheel at this center (axle along z). */
  spin?: V
  /** Ids (or id prefixes ending in "*") this part is allowed to touch or overlap. */
  allow?: string[]
  /** Frame tube: drawn in the x-ray stick model. */
  member?: boolean
}

/* ------------------------------------------------------------------ math */
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const len = (a: V) => Math.hypot(a[0], a[1], a[2])
export const norm = (a: V): V => scale(a, 1 / (len(a) || 1))
export const lerp3 = (a: V, b: V, t: number): V => add(a, scale(sub(b, a), t))
const mirror = (p: V): V => [p[0], p[1], -p[2]]
/** Point on segment a-b where x equals the given value. */
const atX = (a: V, b: V, x: number): V => lerp3(a, b, (x - a[0]) / (b[0] - a[0]))
/** Point on segment a-b where y equals the given value. */
const atY = (a: V, b: V, y: number): V => lerp3(a, b, (y - a[1]) / (b[1] - a[1]))
/** Point on segment a-b where z equals the given value. */
const atZ = (a: V, b: V, z: number): V => lerp3(a, b, (z - a[2]) / (b[2] - a[2]))

/* --------------------------------------------------------------- numbers */
const TUBE = 0.0135 // 1.06 in OD primary members
const TUBE2 = 0.011 // secondary members
const STEER_Y = 0.375 // steering arm and tie rod height, above the hub
export const WHEEL = { radius: 0.298, rIn: 0.145, half: 0.09, frontX: 0.8, rearX: -0.7, frontZ: 0.66, rearZ: 0.62, y: 0.3, rimR: 0.15, rimHalf: 0.07 }

/*
  Left-side frame nodes (the right side mirrors z), traced from the 2025-26
  car (#185): a tall vertical rear roll hoop with bent top corners, a level
  roof that bends down into the front bracing members, lower rails that taper
  into a narrow low nose box carrying the front suspension, and a short engine
  bay behind the hoop with a flat shelf on top.
*/
export const N = {
  R0: [-0.3, 0.2, 0.33] as V, // rear roll hoop, bottom corner
  RT: [-0.3, 1.3, 0.29] as V, // rear roll hoop, top corner (bent)
  F: [0.26, 1.27, 0.25] as V, // roof front corner (bent down into the front bracing member)
  D: [0.52, 0.54, 0.27] as V, // foot of the front bracing member, front of the side impact member
  C: [0.58, 0.2, 0.18] as V, // nose, rear bottom
  T: [0.58, 0.48, 0.16] as V, // nose, rear top
  A: [1.04, 0.2, 0.18] as V, // nose, front bottom
  B: [1.04, 0.48, 0.16] as V, // nose, front top
  P0: [-0.8, 0.2, 0.27] as V, // engine bay, rear bottom
  P1: [-0.8, 0.74, 0.27] as V, // engine bay, rear top
}
/** Bend radius of the roll hoop's top corners and of the roof-to-front-brace bend. */
const BEND = { hoop: 0.12, roof: 0.16 }

/** Rounds each interior corner of a polyline with an arc of the given radius. */
function filleted(pts: V[], r: number, steps = 4): V[] {
  const out: V[] = [pts[0]]
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = norm(sub(pts[i - 1], p)), b = norm(sub(pts[i + 1], p))
    const half = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / 2
    const reach = r / Math.tan(half)
    const center = add(p, scale(norm(add(a, b)), r / Math.sin(half)))
    const u = sub(add(p, scale(a, reach)), center), w = sub(add(p, scale(b, reach)), center)
    const turn = Math.PI - 2 * half
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      out.push(add(center, scale(add(scale(u, Math.sin((1 - t) * turn)), scale(w, Math.sin(t * turn))), 1 / Math.sin(turn))))
    }
  }
  out.push(pts[pts.length - 1])
  return out
}
/** Middle of the arc that `filleted` puts at corner p. */
function bendMid(prev: V, p: V, next: V, r: number): V {
  const a = norm(sub(prev, p)), b = norm(sub(next, p))
  const half = Math.acos(dot(a, b)) / 2
  const center = add(p, scale(norm(add(a, b)), r / Math.sin(half)))
  return add(center, scale(norm(sub(p, center)), r))
}

export function buildSpec(): Part[] {
  const parts: Part[] = []
  const put = (p: Part) => { parts.push(p); return p }
  const tube = (id: string, a: V, b: V, r = TUBE, group: GroupKey = "chassis", mat: MatKey = "frame", extra: Partial<Part> = {}) =>
    put({ id, group, mat, shapes: [{ kind: "cyl", a, b, r }], member: group === "chassis" && mat === "frame", ...extra })
  /** One bent frame tube through the given corners, with smooth bends. */
  const bent = (id: string, corners: V[], r: number) => {
    const pts = filleted(corners, r)
    const shapes: Shape[] = []
    for (let i = 1; i < pts.length; i++) shapes.push({ kind: "cyl", a: pts[i - 1], b: pts[i], r: TUBE })
    for (let i = 1; i < pts.length - 1; i++) shapes.push({ kind: "sphere", c: pts[i], r: TUBE })
    return put({ id, group: "chassis", mat: "frame", shapes, member: true })
  }
  /** Left and right copies: `fn` receives a mirroring function and a side suffix. */
  const both = (fn: (m: (p: V) => V, s: "L" | "R", sign: 1 | -1) => void) => {
    fn((p) => p, "L", 1)
    fn(mirror, "R", -1)
  }

  /* ---------------------------------------------------------------- frame */
  // Rear roll hoop: one bent tube, straight up both sides and across the top.
  bent("rrh", [N.R0, N.RT, mirror(N.RT), mirror(N.R0)], BEND.hoop)
  const onHoop = (y: number) => atY(N.R0, N.RT, y)
  const R1 = onHoop(0.58) // side impact height
  const U = onHoop(0.74) // engine bay top
  const RB = onHoop(0.98) // rear brace
  const roofStart = bendMid(N.R0, N.RT, mirror(N.RT), BEND.hoop)
  both((m, s) => {
    // Roof member off the hoop's top bend, bending down into the front bracing member.
    bent(`roof-${s}`, [m(roofStart), m(N.F), m(N.D)], BEND.roof)
    const members: [string, V, V][] = [
      ["lfs", N.R0, N.C], ["sim", R1, N.D], ["toe", N.D, N.T], ["pillar", atX(N.R0, N.C, 0.5), N.D],
      ["nose-low", N.C, N.A], ["nose-top", N.T, N.B], ["nose-rear", N.C, N.T], ["nose-front", N.A, N.B],
      ["bay-low", N.R0, N.P0], ["bay-up", U, N.P1], ["bay-post", N.P0, N.P1], ["rear-brace", RB, N.P1],
    ]
    for (const [id, a, b] of members) tube(`${id}-${s}`, m(a), m(b))
  })
  const crosses: [string, V][] = [["x-r0", N.R0], ["x-r1", R1], ["x-u", U], ["x-c", N.C], ["x-t", N.T], ["x-a", N.A], ["x-b", N.B], ["x-p0", N.P0], ["x-p1", N.P1]]
  for (const [id, p] of crosses) tube(id, p, mirror(p))
  const roofCross = atX(roofStart, N.F, 0.08)
  tube("x-roof", roofCross, mirror(roofCross))
  // Secondary cross members that carry the seat, pedals, rack, engine plate, and dash.
  const onLfs = (x: number) => atX(N.R0, N.C, x)
  const onNose = (x: number) => atX(N.C, N.A, x)
  const onBayLow = (x: number) => atX(N.R0, N.P0, x)
  const onFbm = (y: number) => atY(N.F, N.D, y)
  const seatX = onLfs(0), pedalX = onNose(0.8), rackX = onNose(0.99)
  const plateFront = onBayLow(-0.36), plateRear = onBayLow(-0.76)
  const dashX = onFbm(0.95)
  for (const [id, p] of [["x-seat", seatX], ["x-pedal", pedalX], ["x-rack", rackX], ["x-plate-f", plateFront], ["x-plate-r", plateRear], ["x-dash", dashX]] as [string, V][]) {
    tube(id, p, mirror(p), TUBE2)
  }
  // Welded nodes where tubes meet, so joints read as joints rather than gaps.
  both((m, s) => {
    for (const [k, p] of Object.entries({ R0: N.R0, D: N.D, C: N.C, T: N.T, A: N.A, B: N.B, P0: N.P0, P1: N.P1, R1, U, RB })) {
      put({ id: `node-${k}-${s}`, group: "chassis", mat: "frame", allow: ["rrh", "roof-*"], shapes: [{ kind: "sphere", c: m(p), r: TUBE * 1.12 }] })
    }
  })

  /* ------------------------------------------------- floor and skid plates */
  const under = (p: V): V => [p[0], p[1] - TUBE - 0.002, p[2]]
  put({
    id: "skid-rear", group: "skid", mat: "skid", allow: ["lfs-*", "x-r0", "x-c", "x-seat", "node-*", "bay-low-*", "rrh", "nose-low-*", "nose-rear-*"],
    shapes: [{ kind: "panel", t: 0.004, points: [under(N.R0), under(N.C), under(mirror(N.C)), under(mirror(N.R0))] }],
  })
  put({
    id: "skid-front", group: "skid", mat: "skid", allow: ["nose-low-*", "x-c", "x-a", "x-pedal", "x-rack", "node-*", "skid-rear", "nose-rear-*", "nose-front-*", "lfs-*"],
    shapes: [{ kind: "panel", t: 0.004, points: [under(N.C), under(N.A), under(mirror(N.A)), under(mirror(N.C))] }],
  })

  /* ----------------------------------------------------------- body panels */
  // Orange sheet riveted to the outside of the cockpit sides and the nose, a
  // flat shelf over the engine bay, and the number on the back of the firewall.
  both((m, s, sign) => {
    const out = TUBE + 0.002
    const simAt = (x: number) => atX(R1, N.D, x)
    const bottom = (x: number): V => { const lo = onLfs(x), hi = simAt(x), p = lerp3(lo, hi, 0.1); return [x, p[1], p[2] + out] }
    const top = (x: number): V => { const hi = simAt(x); return [x, hi[1], hi[2] + out] }
    const pts: V[] = [bottom(-0.26), bottom(0.46), top(0.46), top(-0.27)]
    put({ id: `body-${s}`, group: s === "L" ? "bodyL" : "bodyR", mat: "panel", allow: [`sim-${s}`, `lfs-${s}`, "rrh", "node-*"], shapes: [
      { kind: "panel", t: 0.003, points: pts.map(m), map: sign > 0 ? "livery" : "livery-flip", outward: [0, 0, sign] },
      { kind: "panel", t: 0.003, points: pts.map(m), outward: [0, 0, -sign], mat: "sheet" },
    ] })
    const nose = (x: number, y: number): V => [x, y, atX(N.C, N.A, x)[2] + (atY(N.C, N.T, y)[2] - N.C[2]) + out]
    const npts: V[] = [nose(0.61, 0.215), nose(1.02, 0.215), nose(1.02, 0.465), nose(0.61, 0.465)]
    put({ id: `nose-panel-${s}`, group: s === "L" ? "bodyL" : "bodyR", mat: "orange", allow: [`nose-*-${s}`, "node-*"], shapes: [
      { kind: "panel", t: 0.003, points: npts.map(m), outward: [0, 0, sign] },
      { kind: "panel", t: 0.003, points: npts.map(m), outward: [0, 0, -sign], mat: "sheet" },
    ] })
  })
  const noseTopY = N.T[1] + TUBE + 0.0015
  put({ id: "nose-top", group: "chassis", mat: "orange", allow: ["nose-top-*", "x-b", "node-*", "ua-*"], shapes: [
    { kind: "panel", t: 0.003, points: [[0.76, noseTopY, 0.155], [1.03, noseTopY, 0.155], [1.03, noseTopY, -0.155], [0.76, noseTopY, -0.155]], outward: [0, 1, 0] },
  ] })
  const shelfY = U[1] + TUBE + 0.0015
  put({ id: "shelf", group: "chassis", mat: "sheet", allow: ["bay-up-*", "x-u", "x-p1", "rrh", "node-*", "rear-brace-*", "bay-post-*", "tank"], shapes: [
    { kind: "panel", t: 0.003, points: [[U[0] - TUBE, shelfY, U[2] - 0.01], [N.P1[0], shelfY, N.P1[2] - 0.01], [N.P1[0], shelfY, -N.P1[2] + 0.01], [U[0] - TUBE, shelfY, -U[2] + 0.01]], outward: [0, 1, 0] },
  ] })
  // Firewall: black sheet on the cockpit side of the hoop, numbered on the back.
  const fwX = N.R0[0] + TUBE + 0.0015
  const fwPts: V[] = [[fwX, 0.215, 0.31], [fwX, 1.17, 0.275], [fwX, 1.275, 0.17], [fwX, 1.275, -0.17], [fwX, 1.17, -0.275], [fwX, 0.215, -0.31]]
  put({ id: "firewall", group: "ergonomics", mat: "sheet", allow: ["rrh", "x-r0", "x-r1", "x-u", "node-*", "logger", "skid-rear", "sim-*", "lfs-*", "bay-*"], shapes: [
    { kind: "panel", t: 0.003, points: fwPts, outward: [1, 0, 0] },
    { kind: "panel", t: 0.003, points: fwPts, outward: [-1, 0, 0], map: "number", mat: "number" },
  ] })

  /* ---------------------------------------------------- front suspension */
  both((m, s) => {
    const g: GroupKey = s === "L" ? "fl" : "fr"
    const fx = WHEEL.frontX
    const c: V = [fx, WHEEL.y, WHEEL.frontZ]
    const lbj: V = [fx, 0.17, 0.54], ubj: V = [fx, 0.43, 0.52]
    // Lower arms pivot on top of the nose's bottom rail, upper arms on its top rail.
    const lift = (p: V): V => [p[0], p[1] + 0.009, p[2]]
    const lowRear = lift(onNose(0.66)), lowFront = lift(onNose(0.94))
    const upRear = atX(N.T, N.B, 0.68), upFront = atX(N.T, N.B, 0.92)
    const frame = [`nose-low-${s}`, `nose-top-${s}`, `nose-panel-${s}`]
    tube(`la-rear-${s}`, m(lowRear), m(lbj), TUBE2, g, "steel", { allow: frame })
    tube(`la-front-${s}`, m(lowFront), m(lbj), TUBE2, g, "steel", { allow: frame })
    tube(`ua-rear-${s}`, m(upRear), m(ubj), TUBE2, g, "steel", { allow: frame })
    tube(`ua-front-${s}`, m(upFront), m(ubj), TUBE2, g, "steel", { allow: frame })
    // Cross brace on the lower arm that carries the shock.
    const bA = atZ(lowRear, lbj, 0.43), bB = atZ(lowFront, lbj, 0.43)
    tube(`la-brace-${s}`, m(bA), m(bB), 0.009, g, "steel", { allow: [`la-*-${s}`] })
    // Upright (knuckle), spindle, hub, brake rotor and caliper, steering arm.
    tube(`upright-${s}`, m(lbj), m(ubj), 0.02, g, "alu", { allow: [`la-*-${s}`, `ua-*-${s}`] })
    const knuckleAtHub = atY(lbj, ubj, WHEEL.y)
    put({ id: `hub-${s}`, group: g, mat: "alu", spin: m(c), allow: [`upright-${s}`, `rim-${s}`], shapes: [{ kind: "cyl", a: m(knuckleAtHub), b: m([c[0], c[1], 0.69]), r: 0.04 }] })
    put({ id: `rotor-${s}`, group: g, mat: "rotor", spin: m(c), allow: [`hub-${s}`, `caliper-${s}`], shapes: [{ kind: "cyl", a: m([c[0], c[1], 0.565]), b: m([c[0], c[1], 0.571]), r: 0.09 }] })
    put({
      id: `caliper-${s}`, group: g, mat: "red", allow: [`rotor-${s}`, `upright-${s}`],
      shapes: [
        { kind: "box", c: m([c[0] - 0.062, c[1] + 0.062, 0.568]), size: [0.05, 0.034, 0.03], rot: [0, 0, Math.PI / 4] },
        { kind: "box", c: m([c[0] - 0.03, c[1] + 0.058, 0.55]), size: [0.06, 0.016, 0.012], rot: [0, 0, Math.PI / 5] },
      ],
    })
    const armRoot = atY(lbj, ubj, STEER_Y)
    const armTip: V = [fx + 0.08, STEER_Y, 0.505]
    tube(`steer-arm-${s}`, m(armRoot), m(armTip), 0.01, g, "alu", { allow: [`upright-${s}`] })
    // Coilover: lower eye on the A-arm brace, upper eye on a tab welded to the
    // outside of the front bracing member.
    const tabAt = onFbm(0.8)
    put({ id: `shock-tab-${s}`, group: "chassis", mat: "frame", allow: [`roof-${s}`], shapes: [{ kind: "box", c: m(add(tabAt, [0, 0, 0.045])), size: [0.03, 0.04, 0.09] }] })
    const shockLow = lerp3(bA, bB, 0.45), shockTop = add(tabAt, [0, 0, 0.075])
    coilover(`shock-${s}`, g, m(shockLow), m(shockTop), [`la-brace-${s}`, `shock-tab-${s}`, `la-*-${s}`])
    wheel(s, g, m(c))
  })

  /* ----------------------------------------------------- rear suspension */
  both((m, s) => {
    const g: GroupKey = s === "L" ? "rl" : "rr"
    const c: V = [WHEEL.rearX, WHEEL.y, WHEEL.rearZ]
    const kz = 0.48
    const kBot: V = [c[0], 0.14, kz], kTop: V = [c[0], 0.45, kz]
    tube(`knuckle-${s}`, m(kBot), m(kTop), 0.022, g, "alu", { allow: [`tarm-*-${s}`, `camber-*-${s}`, `halfshaft-${s}`] })
    put({ id: `rhub-${s}`, group: g, mat: "alu", spin: m(c), allow: [`knuckle-${s}`, `rrim-${s}`, `halfshaft-${s}`], shapes: [{ kind: "cyl", a: m([c[0], c[1], kz]), b: m([c[0], c[1], 0.65]), r: 0.04 }] })
    put({ id: `rrotor-${s}`, group: g, mat: "rotor", spin: m(c), allow: [`rhub-${s}`, `rcaliper-${s}`], shapes: [{ kind: "cyl", a: m([c[0], c[1], 0.512]), b: m([c[0], c[1], 0.518]), r: 0.09 }] })
    put({
      id: `rcaliper-${s}`, group: g, mat: "red", allow: [`rrotor-${s}`, `knuckle-${s}`],
      shapes: [
        { kind: "box", c: m([c[0] - 0.062, c[1] + 0.062, 0.515]), size: [0.05, 0.034, 0.03], rot: [0, 0, Math.PI / 4] },
        { kind: "box", c: m([c[0] - 0.03, c[1] + 0.058, 0.5]), size: [0.06, 0.016, 0.012], rot: [0, 0, Math.PI / 5] },
      ],
    })
    // Trailing arm: a triangulated arm from a pivot on the lower frame rail back
    // to the knuckle, with a diagonal strut, like the car's truss arms.
    const pivotOnFrame = onLfs(-0.02)
    const pivot: V = [pivotOnFrame[0], pivotOnFrame[1] + 0.008, pivotOnFrame[2] + 0.04]
    put({ id: `tarm-bush-${s}`, group: g, mat: "dark", allow: [`lfs-${s}`, `tarm-*-${s}`], shapes: [{ kind: "cyl", a: m([pivot[0], pivot[1], pivotOnFrame[2] + 0.01]), b: m([pivot[0], pivot[1], pivot[2] + 0.025]), r: 0.02 }] })
    const tarmEnd: V = [c[0], 0.205, kz]
    const tarmTop: V = [c[0] + 0.03, 0.36, kz]
    tube(`tarm-low-${s}`, m(pivot), m(tarmEnd), 0.02, g, "steel", { allow: [`tarm-bush-${s}`, `knuckle-${s}`, `tarm-*-${s}`] })
    tube(`tarm-strut-${s}`, m(atX(pivot, tarmEnd, -0.42)), m(tarmTop), 0.013, g, "steel", { allow: [`tarm-low-${s}`, `knuckle-${s}`] })
    // Camber links: lower from the bay's bottom rail, upper from its rear post.
    const lowIn: V = add(onBayLow(c[0]), [0, 0.01, 0]), upIn = atY(N.P0, N.P1, 0.45)
    tube(`camber-low-${s}`, m(lowIn), m([c[0], 0.15, kz]), TUBE2, g, "steel", { allow: [`bay-low-${s}`, `knuckle-${s}`] })
    tube(`camber-up-${s}`, m(upIn), m([c[0], 0.43, kz]), TUBE2, g, "steel", { allow: [`bay-post-${s}`, `knuckle-${s}`] })
    // Coilover standing up from the trailing arm to a tab on the rear brace,
    // just behind the hoop.
    const rtabAt = atX(RB, N.P1, -0.34)
    put({ id: `rshock-tab-${s}`, group: "chassis", mat: "frame", allow: [`rear-brace-${s}`], shapes: [{ kind: "box", c: m(add(rtabAt, [0, 0, 0.045])), size: [0.03, 0.04, 0.09] }] })
    const shockLow = atX(pivot, tarmEnd, -0.3)
    const shockTop = add(rtabAt, [0, 0, 0.075])
    coilover(`rshock-${s}`, g, m(shockLow), m(shockTop), [`tarm-low-${s}`, `rshock-tab-${s}`])
    wheel(s, g, m(c), "r")
  })

  /* ------------------------------------------------------------ steering */
  const rackY = rackX[1] + TUBE2 + 0.035
  const rackA: V = [rackX[0], rackY, 0.145]
  put({ id: "rack", group: "steer", mat: "alu", allow: ["tierod-*", "column-low", "rack-mount-*"], shapes: [{ kind: "cyl", a: mirror(rackA), b: rackA, r: 0.022 }] })
  both((m, s) => {
    put({ id: `rack-mount-${s}`, group: "steer", mat: "alu", allow: ["rack", "x-rack"], shapes: [{ kind: "box", c: m([rackX[0], (rackX[1] + rackY) / 2, 0.09]), size: [0.04, rackY - rackX[1], 0.03] }] })
    tube(`tierod-${s}`, m(rackA), m([WHEEL.frontX + 0.08, STEER_Y, 0.505]), 0.009, "steer", "steel", { allow: ["rack", `steer-arm-${s}`, `nose-panel-${s}`] })
  })

  /* --------------------------------------------------------- ergonomics */
  // Bucket seat: pan and back, each with side bolsters.
  const seatTop = seatX[1] + TUBE2
  put({ id: "seat-pan", group: "ergonomics", mat: "seat", allow: ["x-seat", "seat-back", "seat-*"], shapes: [{ kind: "box", c: [0.02, seatTop + 0.026, 0], size: [0.4, 0.052, 0.38], round: 0.02 }] })
  const backBottom: V = [-0.155, seatTop + 0.03, 0], backTop: V = [-0.2, 0.86, 0]
  const backLen = len(sub(backTop, backBottom))
  const backMid = lerp3(backBottom, backTop, 0.5)
  const backTilt = Math.atan2(backTop[0] - backBottom[0], backTop[1] - backBottom[1])
  put({ id: "seat-back", group: "ergonomics", mat: "seat", allow: ["seat-*"], shapes: [{ kind: "box", c: backMid, size: [0.05, backLen, 0.38], rot: [0, 0, -backTilt], round: 0.02 }] })
  both((m, s) => {
    const fwd: V = [Math.cos(backTilt), Math.sin(backTilt), 0]
    put({ id: `seat-wing-${s}`, group: "ergonomics", mat: "seat", allow: ["seat-back", "seat-pan", `seat-bolster-${s}`], shapes: [
      { kind: "box", c: m(add(add(backMid, scale(fwd, 0.045)), [0, 0.02, 0.165])), size: [0.09, backLen * 0.82, 0.05], rot: [0, 0, -backTilt], round: 0.02 },
    ] })
    put({ id: `seat-bolster-${s}`, group: "ergonomics", mat: "seat", allow: ["seat-pan", `seat-wing-${s}`], shapes: [
      { kind: "box", c: m([0.03, seatTop + 0.065, 0.165]), size: [0.3, 0.05, 0.05], round: 0.02 },
    ] })
  })
  put({ id: "seat-belt", group: "ergonomics", mat: "red", allow: ["seat-back", "seat-pan"], shapes: [
    { kind: "box", c: [backTop[0] + 0.03, 0.66, 0.08], size: [0.006, 0.36, 0.045], rot: [0, 0, -backTilt] },
    { kind: "box", c: [backTop[0] + 0.03, 0.66, -0.08], size: [0.006, 0.36, 0.045], rot: [0, 0, -backTilt] },
  ] })
  // Steering column (with a U-joint) from the rack's pinion back to the wheel.
  const pinion: V = [rackX[0] - 0.005, rackY + 0.012, 0]
  const uj: V = [0.7, 0.5, 0]
  const wheelHub: V = [0.33, 0.76, 0]
  tube("column-low", pinion, uj, 0.012, "ergonomics", "steel", { allow: ["rack", "ujoint", "column-up"] })
  tube("column-up", uj, wheelHub, 0.012, "ergonomics", "steel", { allow: ["ujoint", "column-low", "steering-wheel"] })
  put({ id: "ujoint", group: "ergonomics", mat: "steel", allow: ["column-*"], shapes: [{ kind: "sphere", c: uj, r: 0.02 }] })
  const colDir = norm(sub(wheelHub, uj))
  const wheelC = add(wheelHub, scale(colDir, 0.01))
  put({
    id: "steering-wheel", group: "ergonomics", mat: "dark", allow: ["column-up"],
    shapes: [
      { kind: "torus", c: wheelC, axis: colDir, R: 0.13, r: 0.014 },
      { kind: "cyl", a: sub(wheelC, scale(colDir, 0.02)), b: add(wheelC, scale(colDir, 0.015)), r: 0.03 },
      { kind: "cyl", a: wheelC, b: add(wheelC, [0, 0, 0.12]), r: 0.008 },
      { kind: "cyl", a: wheelC, b: add(wheelC, [0, 0, -0.12]), r: 0.008 },
      { kind: "cyl", a: wheelC, b: add(wheelC, scale(norm([-colDir[1], colDir[0], 0]), -0.12)), r: 0.008 },
    ],
  })
  // Pedals pivot on a cross in the nose; the brake pedal pushes two master
  // cylinders mounted on the front bulkhead.
  const mcPlateX = N.A[0] - TUBE - 0.003
  put({ id: "mc-plate", group: "ergonomics", mat: "alu", allow: ["nose-front-*", "mc-*"], shapes: [{ kind: "box", c: [mcPlateX, 0.37, 0], size: [0.006, 0.08, 0.32] }] })
  const pedalTop = (z: number): V => [0.72, 0.43, z]
  for (const [id, z] of [["brake", 0.07], ["gas", -0.07]] as const) {
    const base: V = [pedalX[0], pedalX[1], z]
    tube(`pedal-${id}`, base, pedalTop(z), 0.01, "ergonomics", "steel", { allow: ["x-pedal", `pedal-pad-${id}`, "mc-rod-*"] })
    put({ id: `pedal-pad-${id}`, group: "ergonomics", mat: "dark", allow: [`pedal-${id}`], shapes: [{ kind: "box", c: pedalTop(z), size: [0.014, 0.08, 0.06], rot: [0, 0, -0.3], round: 0.005 }] })
  }
  for (const dz of [0.035, -0.035]) {
    // Pushrods from the brake pedal arm forward to the two master cylinders.
    const from = atY([pedalX[0], pedalX[1], 0.07], pedalTop(0.07), 0.35)
    const mcStart = mcPlateX - 0.075
    const k = dz > 0 ? "a" : "b"
    put({ id: `mc-brake-${k}`, group: "ergonomics", mat: "alu", allow: ["mc-plate", `mc-rod-${k}`], shapes: [{ kind: "cyl", a: [mcStart, 0.35, 0.07 + dz], b: [mcPlateX - 0.002, 0.35, 0.07 + dz], r: 0.014 }] })
    tube(`mc-rod-${k}`, [from[0], 0.35, 0.07], [mcStart + 0.01, 0.35, 0.07 + dz], 0.005, "ergonomics", "steel", { allow: ["pedal-brake", `mc-brake-${k}`] })
  }

  /* ----------------------------------------------------------- powertrain */
  // Briggs single behind the hoop on a plate, CVT on its left side driving the
  // gearbox at the back of the bay, CV half shafts out to the rear hubs.
  const plateTop = plateFront[1] + TUBE2 + 0.009
  put({ id: "engine-plate", group: "chassis", mat: "sheet", allow: ["x-plate-*", "engine", "gearbox"], shapes: [{ kind: "box", c: [-0.56, plateTop - 0.0045, 0], size: [0.43, 0.009, 0.4] }] })
  const eng = { x: -0.48, w: 0.29, h: 0.27, z0: -0.1, z1: 0.14 }
  const engC: V = [eng.x, plateTop + eng.h / 2, (eng.z0 + eng.z1) / 2]
  put({ id: "engine", group: "powertrain", mat: "engine", allow: ["engine-plate", "cylinder", "recoil", "carb", "crank", "cyl-fin-*"], shapes: [{ kind: "box", c: engC, size: [eng.w, eng.h, eng.z1 - eng.z0], round: 0.025 }] })
  const tilt = (25 * Math.PI) / 180
  const cylBase: V = [-0.5, plateTop + eng.h - 0.012, 0.03]
  const cylDir: V = [-Math.sin(tilt), Math.cos(tilt), 0]
  const cylTop = add(cylBase, scale(cylDir, 0.16))
  put({ id: "cylinder", group: "powertrain", mat: "engine", allow: ["engine", "cyl-fin-*", "head", "exhaust"], shapes: [{ kind: "cyl", a: cylBase, b: cylTop, r: 0.068 }] })
  for (let i = 0; i < 7; i++) {
    const p = add(cylBase, scale(cylDir, 0.05 + i * 0.016))
    put({ id: `cyl-fin-${i}`, group: "powertrain", mat: "alu", allow: ["cylinder", "engine", "cyl-fin-*"], shapes: [{ kind: "cyl", a: add(p, scale(cylDir, -0.003)), b: add(p, scale(cylDir, 0.003)), r: 0.1 }] })
  }
  const headC = add(cylTop, scale(cylDir, 0.012))
  put({ id: "head", group: "powertrain", mat: "alu", allow: ["cylinder", "exhaust", "cyl-fin-*"], shapes: [{ kind: "box", c: headC, size: [0.13, 0.045, 0.13], rot: [0, 0, tilt], round: 0.012 }] })
  put({ id: "recoil", group: "powertrain", mat: "dark", allow: ["engine"], shapes: [{ kind: "cyl", a: [-0.46, engC[1], eng.z0 + 0.01], b: [-0.46, engC[1], eng.z0 - 0.05], r: 0.1 }] })
  put({ id: "carb", group: "powertrain", mat: "alu", allow: ["engine", "air-filter"], shapes: [{ kind: "box", c: [-0.6, 0.45, eng.z0 - 0.025], size: [0.05, 0.05, 0.05], round: 0.01 }] })
  put({ id: "air-filter", group: "powertrain", mat: "dark", allow: ["carb"], shapes: [{ kind: "cyl", a: [-0.6, 0.45, eng.z0 - 0.045], b: [-0.6, 0.45, eng.z0 - 0.13], r: 0.045 }] })
  const mufflerA: V = [-0.62, 0.62, -0.16], mufflerB: V = [-0.79, 0.62, -0.16]
  tube("exhaust", add(headC, [-0.005, 0.004, -0.045]), add(mufflerA, [-0.012, 0, 0]), 0.016, "powertrain", "steel", { allow: ["head", "muffler", "cylinder"] })
  put({ id: "muffler", group: "powertrain", mat: "steel", allow: ["exhaust"], shapes: [{ kind: "cyl", a: mufflerA, b: mufflerB, r: 0.05 }] })
  // Fuel tank strapped on the shelf over the engine bay.
  put({ id: "tank", group: "powertrain", mat: "tank", allow: ["shelf", "tank-cap"], shapes: [{ kind: "cyl", a: [-0.6, shelfY + 0.0015, 0], b: [-0.6, shelfY + 0.17, 0], r: 0.08 }] })
  put({ id: "tank-cap", group: "powertrain", mat: "dark", allow: ["tank"], shapes: [{ kind: "cyl", a: [-0.6, shelfY + 0.165, 0.03], b: [-0.6, shelfY + 0.19, 0.03], r: 0.022 }] })
  const gb = { x0: -0.775, x1: -0.645, z: 0.13, h: 0.24 }
  const gbC: V = [(gb.x0 + gb.x1) / 2, plateTop + gb.h / 2, 0]
  put({ id: "gearbox", group: "powertrain", mat: "engine", allow: ["engine-plate", "gb-input", "halfshaft-*", "cv-in-*"], shapes: [{ kind: "box", c: gbC, size: [gb.x1 - gb.x0, gb.h, gb.z * 2], round: 0.02 }] })
  const primary: [number, number] = [-0.5, 0.37], secondary: [number, number] = [-0.71, 0.44]
  const cvtZ0 = 0.16, cvtZ1 = 0.235
  put({ id: "cvt", group: "powertrain", mat: "cvt", allow: ["crank", "gb-input"], shapes: [{ kind: "stadium", a: primary, b: secondary, r: 0.1, z0: cvtZ0, z1: cvtZ1 }] })
  tube("crank", [primary[0], primary[1], eng.z1 - 0.01], [primary[0], primary[1], cvtZ0 + 0.01], 0.02, "powertrain", "steel", { allow: ["engine", "cvt"] })
  tube("gb-input", [secondary[0], secondary[1], gb.z - 0.01], [secondary[0], secondary[1], cvtZ0 + 0.01], 0.02, "powertrain", "steel", { allow: ["gearbox", "cvt"] })
  both((m, s) => {
    const out: V = [-0.71, WHEEL.y - 0.012, gb.z - 0.01]
    const hub: V = [WHEEL.rearX, WHEEL.y, 0.49]
    tube(`halfshaft-${s}`, m(out), m(hub), 0.014, "powertrain", "steel", { allow: ["gearbox", `knuckle-${s}`, `rhub-${s}`, `cv-*-${s}`] })
    const dir = norm(sub(hub, out))
    put({ id: `cv-in-${s}`, group: "powertrain", mat: "dark", allow: ["gearbox", `halfshaft-${s}`], shapes: [{ kind: "cyl", a: m(add(out, scale(dir, 0.008))), b: m(add(out, scale(dir, 0.07))), r: 0.03 }] })
    const pOuter = atZ(out, hub, 0.44)
    put({ id: `cv-out-${s}`, group: "powertrain", mat: "dark", allow: [`halfshaft-${s}`], shapes: [{ kind: "cyl", a: m(add(pOuter, scale(dir, -0.065))), b: m(pOuter), r: 0.03 }] })
  })

  /* ---------------------------------------------------------- electronics */
  const dashY = dashX[1] + TUBE2 + 0.035
  put({ id: "dash", group: "electronics", mat: "dark", allow: ["x-dash", "dash-screen", "kill-switch"], shapes: [{ kind: "box", c: [dashX[0], dashY, 0], size: [0.04, 0.07, 0.16], round: 0.01 }] })
  put({ id: "dash-screen", group: "electronics", mat: "glow", allow: ["dash"], shapes: [{ kind: "box", c: [dashX[0] - 0.021, dashY, 0], size: [0.004, 0.05, 0.12] }] })
  put({ id: "kill-switch", group: "electronics", mat: "red", allow: ["dash"], shapes: [{ kind: "cyl", a: [dashX[0], dashY + 0.03, 0.055], b: [dashX[0], dashY + 0.052, 0.055], r: 0.012 }] })
  const loggerX = fwX + 0.0015 + 0.015
  put({ id: "logger", group: "electronics", mat: "board", allow: ["firewall", "harness"], shapes: [{ kind: "box", c: [loggerX, 0.95, 0.2], size: [0.03, 0.1, 0.13], round: 0.008 }] })
  // Brake light on the back of the hoop's top, facing the cars behind.
  put({ id: "brake-light", group: "electronics", mat: "light", allow: ["rrh"], shapes: [{ kind: "box", c: [N.RT[0] - TUBE - 0.015, N.RT[1], 0], size: [0.03, 0.04, 0.1], round: 0.008 }] })
  // Wiring harness along the inside of the cage from the dash to the logger.
  const harnessPts: V[] = [[dashX[0] - 0.01, dashY + 0.01, 0.07], [0.36, 1.06, 0.17], [0.24, 1.2, 0.2], [0.0, 1.22, 0.205], [-0.2, 1.2, 0.21], [-0.255, 1.08, 0.215], [loggerX, 1.0, 0.215]]
  put({ id: "harness", group: "electronics", mat: "harness", allow: ["dash", "logger"], shapes: harnessPts.slice(1).map((p, i) => ({ kind: "cyl" as const, a: harnessPts[i], b: p, r: 0.006 })) })

  return parts

  /* --------------------------------------------------------------- helpers */
  function coilover(id: string, group: GroupKey, low: V, top: V, allow: string[]) {
    const dir = norm(sub(top, low))
    const L = len(sub(top, low))
    const at = (t: number) => add(low, scale(dir, L * t))
    put({
      id, group, mat: "shock", allow,
      shapes: [
        { kind: "cyl", a: low, b: at(0.08), r: 0.012 }, // lower eye
        { kind: "cyl", a: at(0.06), b: at(0.55), r: 0.014 }, // shaft
        { kind: "cyl", a: at(0.5), b: at(0.94), r: 0.024 }, // body
        { kind: "cyl", a: at(0.92), b: top, r: 0.012 }, // upper eye
      ],
    })
    put({ id: `${id}-spring`, group, mat: "spring", allow: [id], shapes: [{ kind: "spring", a: at(0.16), b: at(0.8), r: 0.032, wire: 0.0065, turns: 9 }] })
  }

  function wheel(s: "L" | "R", group: GroupKey, c: V, prefix = "") {
    const outward: 1 | -1 = c[2] > 0 ? 1 : -1
    put({ id: `${prefix}tire-${s}`, group, mat: "rubber", spin: c, allow: [`${prefix}rim-${s}`], shapes: [{ kind: "tire", c, axis: [0, 0, 1], rIn: WHEEL.rIn, rOut: WHEEL.radius, half: WHEEL.half }] })
    put({
      id: `${prefix}rim-${s}`, group, mat: "wheel", spin: c, allow: [`${prefix}tire-${s}`, `${prefix === "r" ? "rhub" : "hub"}-${s}`],
      shapes: [{ kind: "rim", c, axis: [0, 0, 1], r: WHEEL.rimR, half: WHEEL.rimHalf, face: outward }],
    })
  }
}

/** Where each group travels in the exploded view, and the point a callout points at. */
export const groupSpec: Record<GroupKey, { explode: V; anchor: V }> = {
  chassis: { explode: [0, 0.15, 0], anchor: [N.RT[0], N.RT[1], 0.2] },
  skid: { explode: [0, -0.5, 0], anchor: [0.3, 0.18, 0.2] },
  bodyL: { explode: [0, 0.05, 0.85], anchor: [0.1, 0.4, 0.34] },
  bodyR: { explode: [0, 0.05, -0.85], anchor: [0.1, 0.4, -0.34] },
  powertrain: { explode: [-1.1, 0.4, 0], anchor: [-0.6, 0.41, 0.235] },
  ergonomics: { explode: [0.1, 1.05, 0], anchor: [0.33, 0.76, 0.13] },
  electronics: { explode: [0.3, 0.85, 0], anchor: [0.4, 1.0, 0.08] },
  steer: { explode: [0.75, -0.05, 0], anchor: [0.96, 0.25, 0.14] },
  fl: { explode: [0.55, 0, 0.9], anchor: [WHEEL.frontX, WHEEL.y, WHEEL.frontZ + 0.09] },
  fr: { explode: [0.55, 0, -0.9], anchor: [WHEEL.frontX, WHEEL.y, -WHEEL.frontZ - 0.09] },
  rl: { explode: [-0.55, 0, 0.9], anchor: [WHEEL.rearX, WHEEL.y, WHEEL.rearZ + 0.09] },
  rr: { explode: [-0.55, 0, -0.9], anchor: [WHEEL.rearX, WHEEL.y, -WHEEL.rearZ - 0.09] },
}
