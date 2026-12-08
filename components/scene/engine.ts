import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { groupDrift, groupKeys, loadCar, type Car, type GroupKey, type Piece } from "./car"
import { createMotes } from "./environment"
import { samplePiece, separate, type Path } from "./separate"
import { shots, type Shot } from "./shots"

/*
  One WebGL scene for the home page: the car floating in a dark void, coming
  apart as if in zero g while the page scrolls. The page scrolls; this file
  never moves the DOM. It reads the positions of [data-shot] anchors once per
  layout change, then each frame blends the two shots around the middle of the
  screen and eases the camera and car toward them.

  The explode is not a straight slide. Every piece has its own drift direction,
  tumble axis, and spring: light parts react quickly and overshoot a little,
  heavy ones lag behind, and once apart everything keeps drifting gently. The
  scroll position sets where each spring is pulled; the springs make it feel
  weightless.

  Performance: one renderer, merged geometry per piece, GPU-only particles,
  rendering only while a scene section is on screen, and pixel ratio that steps
  down if frames run slow.
*/

export type EngineOptions = {
  host: HTMLElement
  track: HTMLElement
  /** Up to three label elements, each with a [data-callout-text] child. */
  callouts: HTMLElement[]
  reducedMotion: boolean
  lowPower: boolean
  /** Run even on a software renderer (for testing). */
  force: boolean
  onReady: () => void
  onLost: () => void
  /** Frames are too slow to keep the scene; the caller should dispose it. */
  onSlow: () => void
}

export type Engine = { dispose: () => void }

/** Frames skipped while shaders compile, then frames sampled for the speed check. */
const SLOW_WARMUP = 4
const SLOW_SAMPLES = 12
/** A median frame slower than this (under 10 fps) means software rendering. */
const SLOW_FRAME_MS = 100
/** Shots are authored close to the car; this pulls every camera back to frame it. */
const DIST = 1.45
/** Spring damping ratio: below 1 overshoots a little and settles, like a part drifting to a stop. */
const ZETA = 0.62
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => x * x * (3 - 2 * x)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)

type Pose = {
  radius: number
  theta: number
  phi: number
  target: THREE.Vector3
  explode: number
  tilt: THREE.Vector3
  sx: number
  sy: number
  zoom: number
  lit: Record<GroupKey, number>
  edge: Record<GroupKey, number>
  focus: Set<GroupKey> | null
  callouts: readonly string[]
  /** 1 while the shot has labels to show. */
  label: number
}

function emptyPose(): Pose {
  return {
    radius: 4, theta: 0, phi: 1, target: new THREE.Vector3(), explode: 0, tilt: new THREE.Vector3(), sx: 0, sy: 0, zoom: 1,
    lit: Object.fromEntries(groupKeys.map((k) => [k, 1])) as Record<GroupKey, number>,
    edge: Object.fromEntries(groupKeys.map((k) => [k, 0])) as Record<GroupKey, number>,
    focus: null, callouts: [], label: 0,
  }
}

const sph = new THREE.Spherical()
const offset = new THREE.Vector3()

/** Converts a shot to a pose for a viewport. */
function poseOf(shot: Shot, out: Pose, wide: boolean) {
  offset.set(...shot.cam)
  sph.setFromVector3(offset)
  out.radius = sph.radius
  out.theta = sph.theta
  out.phi = sph.phi
  out.target.set(...shot.target)
  out.explode = shot.explode
  out.tilt.set(...shot.tilt)
  // Wide screens: walkthrough cars sit right of the copy. Narrow screens: above it.
  if (shot.layout === "center") [out.sx, out.sy, out.zoom] = wide ? [0.08, 0.02, 1] : [0, 0.06, 0.95]
  else [out.sx, out.sy, out.zoom] = wide ? [0.2, 0.02, 1] : [0, -0.15, 0.92]
  out.focus = shot.focus ? new Set(shot.focus) : null
  for (const k of groupKeys) {
    const inFocus = !shot.focus || shot.focus.includes(k)
    out.lit[k] = inFocus ? 1 : 0.22
    out.edge[k] = shot.focus && inFocus ? 1 : 0
  }
  out.callouts = shot.callouts ?? []
  out.label = out.callouts.length ? 1 : 0
  return out
}

function angleLerp(a: number, b: number, t: number) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

function blend(a: Pose, b: Pose, t: number, out: Pose) {
  out.radius = lerp(a.radius, b.radius, t)
  out.theta = angleLerp(a.theta, b.theta, t)
  out.phi = lerp(a.phi, b.phi, t)
  out.target.lerpVectors(a.target, b.target, t)
  out.explode = lerp(a.explode, b.explode, t)
  out.tilt.lerpVectors(a.tilt, b.tilt, t)
  out.sx = lerp(a.sx, b.sx, t)
  out.sy = lerp(a.sy, b.sy, t)
  out.zoom = lerp(a.zoom, b.zoom, t)
  for (const k of groupKeys) {
    out.lit[k] = lerp(a.lit[k], b.lit[k], t)
    out.edge[k] = lerp(a.edge[k], b.edge[k], t)
  }
  const near = t < 0.5 ? a : b
  out.focus = near.focus
  out.callouts = near.callouts
  // Labels fade out toward the midpoint between shots and back in after it.
  out.label = near.label * clamp01(Math.abs(t - 0.5) * 2.2 - 0.1)
  return out
}

/** Small deterministic random generator, so the explode looks the same on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Motion = {
  piece: Piece
  dir: THREE.Vector3
  dist: number
  axis: THREE.Vector3
  angle: number
  delay: number
  k: number
  p: number
  v: number
  w: number
  ph: number
  wobble: THREE.Vector3
  spin: number
}

/**
 * Panels that stay on the frame when the car comes apart. The firewall fills the
 * frame behind the seat, wall to wall: there is no direction it can float off in
 * without passing through tubes or other parts.
 */
const STAY_ON_FRAME = new Set(["ergonomics.firewall"])

/** How far each kind of piece travels when the car is fully apart, m. */
function reach(p: Piece) {
  if (p.id === "chassis.frame") return 0
  if (p.id.endsWith(".tire")) return 0.95
  if (p.id.endsWith(".wheel")) return 0.6
  switch (p.group) {
    case "bodyL": case "bodyR": return 0.85
    case "powertrain": return 0.75
    case "ergonomics": return 0.8
    case "electronics": return 0.9
    case "steer": return 0.55
    case "skid": return 0.6
    case "chassis": return 0.7
    default: return 0.55
  }
}

function planMotions(car: Car) {
  const c = car.center
  const out = new THREE.Vector3()
  const motions = car.pieces.map((piece, i) => {
    const rand = seeded(0x185 + i * 7919)
    const r3 = () => new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1)
    out.copy(piece.base).sub(c)
    const away = out.lengthSq() > 1e-6 ? out.clone().normalize() : new THREE.Vector3(0, 1, 0)
    const drift = new THREE.Vector3(...groupDrift[piece.group]).normalize()
    let dir: THREE.Vector3
    if (piece.axle) {
      // Wheels and tires slide off along the axle, the tire further than the rim.
      dir = piece.axle.clone().multiplyScalar(Math.sign(piece.axle.dot(away)) || 1).add(drift.clone().multiplyScalar(0.35)).add(r3().multiplyScalar(0.12))
    } else {
      dir = away.multiplyScalar(0.55).add(drift.multiplyScalar(0.9)).add(r3().multiplyScalar(0.3))
    }
    dir.normalize()
    const frame = piece.id === "chassis.frame"
    const sizeF = 1 / (1 + piece.size * 0.7)
    // Outer parts leave first; parts near the middle wait for room.
    const delay = frame ? 0 : clamp01(0.3 * (1 - out.length() / 1.3)) + rand() * 0.07
    return {
      piece,
      dir,
      dist: reach(piece) * (0.7 + rand() * 0.3),
      axis: r3().normalize(),
      angle: frame ? 0.03 : (0.35 + rand() * 0.95) * sizeF * (piece.axle ? 0.35 : 1),
      delay: Math.min(0.4, delay),
      k: 34 / (1 + Math.sqrt(piece.mass) * 1.4),
      p: 0,
      v: 0,
      w: 0.3 + rand() * 0.45,
      ph: rand() * Math.PI * 2,
      wobble: r3().normalize(),
      spin: 0,
    }
  })
  // Parts that stay on the frame tumble exactly with it.
  const frame = motions.find((m) => m.piece.id === "chassis.frame")
  const stays = (m: Motion) => m === frame || STAY_ON_FRAME.has(m.piece.id)
  if (frame) {
    for (const m of motions) {
      if (m === frame || !STAY_ON_FRAME.has(m.piece.id)) continue
      m.axis = frame.axis
      m.angle = frame.angle
      m.dist = 0
    }
  }
  if (frame) {
    // Hang the stay-on parts from the frame itself, so they follow it exactly.
    for (const m of motions) if (m !== frame && stays(m)) frame.piece.object.attach(m.piece.object)
  }
  return { motions: frame ? motions.filter((m) => m === frame || !stays(m)) : motions, all: motions, stays }
}

/**
 * Makes room in the explode: bends or lengthens paths so no two parts end up
 * inside each other (see separate.ts). One piece per step, for idle time.
 */
function makeRoom(car: Car, plan: ReturnType<typeof planMotions>) {
  const { all, stays } = plan
  const paths: Path[] = all.map((m) => ({
    object: m.piece.object,
    base: m.piece.base,
    baseQ: m.piece.baseQ,
    dir: m.dir,
    dist: m.dist,
    axis: m.axis,
    angle: m.angle,
    fixed: stays(m),
    axle: !!m.piece.axle,
    weight: m.piece.mass,
  }))
  const rand = seeded(0x144)
  return (function* () {
    yield* separate(paths, (i) => samplePiece(all[i].piece.object, rand), car.center)
    paths.forEach((p, i) => (all[i].dist = p.dist))
  })()
}

/** Runs generators a few milliseconds at a time while the browser is idle. */
function inIdle(work: Generator<unknown>[], alive: () => boolean) {
  const later = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 250 }) : setTimeout(fn, 16))
  const step = () => {
    if (!alive()) return
    const end = performance.now() + 8
    while (work.length && performance.now() < end) if (work[0].next().done) work.shift()
    if (work.length) later(step)
  }
  later(step)
}

/**
 * WebGL with a real GPU. Software rasterizers (no GPU, some VMs and CI) can draw
 * the scene but only at a few frames per second, so they get the static
 * background instead unless `force` is set.
 */
function webglSupported(force: boolean) {
  try {
    const c = document.createElement("canvas")
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null
    if (!gl) return false
    if (force) return true
    const info = gl.getExtension("WEBGL_debug_renderer_info")
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension("WEBGL_lose_context")?.loseContext()
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)
  } catch {
    return false
  }
}

export function createEngine(o: EngineOptions): Engine | null {
  if (!webglSupported(o.force)) return null
  const { host, track, callouts, reducedMotion, lowPower } = o

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !lowPower, alpha: true, powerPreference: "high-performance", stencil: false })
  } catch {
    return null
  }
  const maxDpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.75)
  let dpr = maxDpr
  renderer.setPixelRatio(dpr)
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.domElement.setAttribute("aria-hidden", "true")
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const envTex = pmrem.fromScene(room, 0.04).texture
  pmrem.dispose()
  room.traverse((obj) => {
    const m = obj as THREE.Mesh
    m.geometry?.dispose()
    ;(m.material as THREE.Material | undefined)?.dispose()
  })
  scene.environment = envTex
  scene.environmentIntensity = 0.6

  scene.add(new THREE.HemisphereLight(0xe8eef6, 0x0c0d10, 0.7))
  const key = new THREE.DirectionalLight(0xfff4ea, 2.2)
  key.position.set(3, 5, 2)
  const rim = new THREE.DirectionalLight(0x9fc0ff, 2.6)
  rim.position.set(-4, 2.5, -3)
  const under = new THREE.DirectionalLight(0xff9a5a, 0.5)
  under.position.set(1, -3, 2)
  scene.add(key, rim, under)

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60)
  // The car model loads in the background; the loop starts once it is in the scene.
  let car: Car | null = null
  let motions: Motion[] = []
  const pivot = new THREE.Group()
  scene.add(pivot)
  const motes = createMotes(lowPower ? 220 : 520)
  scene.add(motes.points)
  let moteFade = 1

  // --- Layout: anchors and viewport
  let width = 1, height = 1, wide = true
  let anchors: { y: number; pose: Pose }[] = []
  const measure = () => {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    wide = width >= 960
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    // Pixels per world unit at distance 1, so mote sizes are in world units.
    motes.uniforms.uPixel.value = (height * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
    const scrollY = window.scrollY
    anchors = [...track.querySelectorAll<HTMLElement>("[data-shot]")]
      .map((el) => {
        const shot = shots[el.dataset.shot ?? ""]
        const r = el.getBoundingClientRect()
        return shot ? { y: r.top + scrollY + r.height / 2, pose: poseOf(shot, emptyPose(), wide) } : null
      })
      .filter((a): a is { y: number; pose: Pose } => a !== null)
      .sort((a, b) => a.y - b.y)
    invalidate()
  }

  const goal = emptyPose()
  const cur = emptyPose()
  const sampleGoal = () => {
    if (!anchors.length) return poseOf(shots.float, goal, wide)
    const center = window.scrollY + window.innerHeight / 2
    if (center <= anchors[0].y) return blend(anchors[0].pose, anchors[0].pose, 0, goal)
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i], b = anchors[i + 1]
      if (center < b.y) {
        // Hold each shot while its copy is near the middle, then move.
        const t = smooth(clamp01(((center - a.y) / Math.max(1, b.y - a.y) - 0.18) / 0.64))
        return blend(a.pose, b.pose, t, goal)
      }
    }
    const last = anchors[anchors.length - 1].pose
    return blend(last, last, 0, goal)
  }

  // --- Input
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const finePointer = window.matchMedia("(pointer: fine)").matches && !reducedMotion
  const onPointer = (e: PointerEvent) => {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 0.16
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 0.07
  }
  if (finePointer) window.addEventListener("pointermove", onPointer, { passive: true })

  // --- Loop
  let dirty = true
  const invalidate = () => { dirty = true }
  const onScroll = () => invalidate()
  window.addEventListener("scroll", onScroll, { passive: true })

  let raf = 0
  let running = false
  let last = 0
  let time = 0
  let frames = 0
  let slowTime = 0
  const intervals: number[] = []
  let ready = false
  let first = true
  let intro = reducedMotion ? 1 : 0
  const v = new THREE.Vector3()
  const pos = new THREE.Vector3()
  const qa = new THREE.Quaternion()
  const qb = new THREE.Quaternion()
  const zAxis = new THREE.Vector3(0, 0, 1)
  const shown = ["", "", ""]

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    if (!car) return
    const interval = last ? now - last : 0
    const dt = Math.min(0.05, last ? interval / 1000 : 0.016)
    last = now

    // Some browsers (WebKit) hide the renderer name, so software rendering can
    // slip past webglSupported. It shows up as a crawling frame rate that also
    // stalls scrolling; fall back to the static background instead.
    if (!o.force && !reducedMotion && interval && intervals.length < SLOW_WARMUP + SLOW_SAMPLES) {
      intervals.push(interval)
      if (intervals.length === SLOW_WARMUP + SLOW_SAMPLES) {
        const sorted = intervals.slice(SLOW_WARMUP).sort((a, b) => a - b)
        if (sorted[sorted.length >> 1] > SLOW_FRAME_MS) {
          stop()
          o.onSlow()
          return
        }
      }
    }
    const animating = !reducedMotion
    sampleGoal()
    if (first) {
      blend(goal, goal, 0, cur)
      first = false
    }

    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.6)
    let delta = 0
    const step = (a: number, b: number) => { const n = a + (b - a) * k; delta += Math.abs(b - a); return n }
    cur.radius = step(cur.radius, goal.radius)
    const dTheta = angleLerp(cur.theta, goal.theta, 1) - cur.theta
    cur.theta += dTheta * k
    delta += Math.abs(dTheta)
    cur.phi = step(cur.phi, goal.phi)
    delta += cur.target.distanceTo(goal.target) + cur.tilt.distanceTo(goal.tilt)
    cur.target.lerp(goal.target, k)
    cur.tilt.lerp(goal.tilt, k)
    // The explode amount follows scroll directly; the per-piece springs add the lag.
    cur.explode = reducedMotion ? goal.explode : step(cur.explode, goal.explode)
    cur.sx = step(cur.sx, goal.sx)
    cur.sy = step(cur.sy, goal.sy)
    cur.zoom = step(cur.zoom, goal.zoom)
    for (const g of groupKeys) {
      cur.lit[g] = step(cur.lit[g], goal.lit[g])
      cur.edge[g] = step(cur.edge[g], goal.edge[g])
    }
    cur.label = step(cur.label, goal.label)
    cur.focus = goal.focus
    cur.callouts = goal.callouts
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3)
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3)
    if (intro < 1) intro = Math.min(1, intro + dt / 2.4)

    // Springs still settling count as motion, so reduced-motion renders stop only when all is still.
    let settling = 0
    for (const m of motions) settling += Math.abs(m.v)

    // Reduced motion: render only when something changed.
    if (!animating && !dirty && delta < 1e-4 && settling < 1e-4) return
    dirty = false

    if (animating) time += dt
    const introE = easeOut(intro)

    // --- The whole car: drifting attitude from the shot, plus a slow bob and sway.
    const c = car.center
    const idle = animating ? 1 : 0
    pivot.position.set(c.x, c.y + Math.sin(time * 0.6) * 0.035 * idle + (1 - introE) * -0.25, c.z)
    pivot.rotation.set(
      cur.tilt.x + Math.sin(time * 0.43) * 0.02 * idle,
      cur.tilt.y + Math.sin(time * 0.12) * 0.06 * idle - (1 - introE) * 0.9,
      cur.tilt.z + Math.sin(time * 0.31 + 1) * 0.015 * idle,
    )

    // --- Each piece: spring toward its share of the explode, drift, tumble.
    const h = 1 / 120
    const steps = Math.max(1, Math.round(dt / h))
    for (const m of motions) {
      const inFocus = !cur.focus || cur.focus.has(m.piece.group)
      const want = clamp01((cur.explode - m.delay) / (1 - m.delay)) * (cur.focus ? (inFocus ? 1.15 : 0.92) : 1)
      if (reducedMotion) {
        m.p = want
        m.v = 0
      } else {
        const damp = 2 * ZETA * Math.sqrt(m.k)
        for (let s = 0; s < steps; s++) {
          m.v += (m.k * (want - m.p) - damp * m.v) * (dt / steps)
          m.p += m.v * (dt / steps)
        }
      }
      const p = Math.max(0, m.p)
      const drift = p * idle
      pos.copy(m.piece.base).addScaledVector(m.dir, m.dist * m.p)
      pos.x += Math.sin(time * m.w + m.ph) * 0.022 * drift
      pos.y += Math.sin(time * m.w * 1.3 + m.ph * 2) * 0.022 * drift
      pos.z += Math.cos(time * m.w * 0.8 + m.ph) * 0.022 * drift
      m.piece.object.position.copy(pos)
      qa.setFromAxisAngle(m.axis, m.angle * m.p + Math.sin(time * m.w * 0.9 + m.ph) * 0.06 * drift)
      qb.setFromAxisAngle(m.wobble, Math.sin(time * m.w * 0.7 + m.ph * 3) * 0.03 * drift)
      m.piece.object.quaternion.copy(qb).multiply(qa).multiply(m.piece.baseQ)
      if (m.piece.axle) {
        // Wheels and tires turn slowly once they are free.
        m.spin += dt * 0.35 * drift
        m.piece.object.quaternion.multiply(qa.setFromAxisAngle(zAxis, m.spin))
      }
    }

    const pulse = animating ? 0.7 + 0.3 * Math.sin(time * 2.6) : 1
    for (const g of groupKeys) car.shade(g, cur.lit[g], cur.edge[g] * pulse * 0.9)

    // --- Camera: orbit the car's center from the shot, nudged by the pointer.
    // Narrow screens need the camera further back to fit the car's width.
    const aspect = width / height
    const fit = aspect < 1.2 ? Math.min(2.1, Math.pow(1.2 / aspect, 0.85)) : wide ? 1 : 1.12
    sph.set(cur.radius * DIST * fit * cur.zoom * (1 + (1 - introE) * 0.3), Math.min(2.6, Math.max(0.35, cur.phi - pointer.y)), cur.theta + pointer.x)
    v.copy(pivot.position).add(cur.target)
    camera.position.setFromSpherical(sph).add(v)
    camera.lookAt(v)
    camera.setViewOffset(width, height, -cur.sx * width, -cur.sy * height, width, height)

    motes.uniforms.uTime.value = time
    // Dust only reads against the dark showroom; it fades out when the page turns light.
    moteFade += ((document.documentElement.dataset.tone === "light" ? 0 : 1) - moteFade) * Math.min(1, dt * 3)
    motes.uniforms.uOpacity.value = moteFade
    renderer.render(scene, camera)

    // --- Labels on the examined parts.
    for (let i = 0; i < callouts.length; i++) {
      const el = callouts[i]
      const id = cur.callouts[i]
      const piece = id ? car.byId.get(id) : undefined
      if (!piece || cur.label < 0.05) {
        el.style.opacity = "0"
        continue
      }
      piece.object.getWorldPosition(v).project(camera)
      const x = (v.x * 0.5 + 0.5) * width
      const y = (-v.y * 0.5 + 0.5) * height
      if (v.z > 1 || x < 8 || x > width - 8 || y < 60 || y > height - 8) {
        el.style.opacity = "0"
        continue
      }
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      el.toggleAttribute("data-flip", x > (wide ? width * 0.72 : width * 0.6))
      el.style.opacity = String(clamp01((cur.label - 0.3) * 2))
      if (shown[i] !== piece.label) {
        shown[i] = piece.label
        const text = el.querySelector("[data-callout-text]")
        if (text) text.textContent = piece.label
      }
    }

    if (!ready) {
      ready = true
      o.onReady()
    }

    // Adaptive resolution: if frames are slow, render fewer pixels.
    frames++
    slowTime += dt
    if (frames === 90) {
      const avg = slowTime / frames
      if (avg > 1 / 42 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25)
        renderer.setPixelRatio(dpr)
        measure()
      }
      frames = 0
      slowTime = 0
    }
  }

  // Shaders compile in the background first (in parallel where the browser
  // supports it), so the first frame does not stall the page.
  let compiled = false
  let disposed = false
  let ioSeen = false
  const start = () => {
    if (running || !compiled || disposed) return
    running = true
    last = 0
    raf = requestAnimationFrame(frame)
  }
  const stop = () => {
    running = false
    cancelAnimationFrame(raf)
  }

  // Render only while a scene section is on screen.
  const visible = new Set<Element>()
  const io = new IntersectionObserver((entries) => {
    ioSeen = true
    for (const e of entries) {
      if (e.isIntersecting) visible.add(e.target)
      else visible.delete(e.target)
    }
    if (visible.size) start()
    else stop()
  })
  track.querySelectorAll("[data-scene-section]").forEach((el) => io.observe(el))

  const ro = new ResizeObserver(() => measure())
  ro.observe(track)
  ro.observe(host)
  const onResize = () => measure()
  window.addEventListener("resize", onResize)
  measure()
  const begin = () => {
    compiled = true
    if (!ioSeen || visible.size) start()
  }
  loadCar().then(
    (loaded) => {
      if (disposed) return loaded.dispose()
      car = loaded
      const plan = planMotions(loaded)
      motions = plan.motions
      loaded.root.position.copy(loaded.center).negate()
      pivot.add(loaded.root)
      renderer.compileAsync(scene, camera).then(begin, begin)
      // Not needed for the first frame (the car starts whole, outlines dark):
      // the glowing outlines and the room-making for the explode come in idle time.
      inIdle([loaded.buildEdges(), makeRoom(loaded, plan)], () => !disposed)
    },
    () => {
      if (!disposed) o.onLost()
    },
  )

  const onLost = (e: Event) => {
    e.preventDefault()
    stop()
    o.onLost()
  }
  renderer.domElement.addEventListener("webglcontextlost", onLost)

  return {
    dispose() {
      disposed = true
      stop()
      io.disconnect()
      ro.disconnect()
      window.removeEventListener("resize", onResize)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("pointermove", onPointer)
      renderer.domElement.removeEventListener("webglcontextlost", onLost)
      car?.dispose()
      motes.points.geometry.dispose()
      ;(motes.points.material as THREE.Material).dispose()
      envTex.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
