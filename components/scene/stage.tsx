"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Sticky full-screen canvas behind the car walkthrough. three.js loads in its
 * own chunk after the page is interactive and the opening film has buffered,
 * so text, images, and the film come first.
 * Without WebGL, or when frames run too slowly, the page keeps its static
 * background. `?3d=off` skips the scene and `?3d=force` runs it even on a
 * software renderer (both for testing).
 */
export default function Stage() {
  const host = useRef<HTMLDivElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<"idle" | "ready" | "off">("idle")

  useEffect(() => {
    const el = host.current
    const track = el?.closest<HTMLElement>("[data-scene-track]")
    if (!el || !track) return
    let disposed = false
    let engine: { dispose: () => void } | null = null
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number }
    const lowPower = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4 || !!nav.connection?.saveData

    const mode = new URLSearchParams(window.location.search).get("3d")

    const boot = () => {
      if (mode === "off") {
        setState("off")
        return
      }
      import("./engine")
        .then(({ createEngine }) => {
          if (disposed) return
          engine = createEngine({
            host: el,
            track,
            callouts: [...(labels.current?.children ?? [])] as HTMLElement[],
            reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            lowPower,
            force: mode === "force",
            onReady: () => setState("ready"),
            onLost: () => setState("off"),
            onSlow: () => {
              engine?.dispose()
              engine = null
              setState("off")
            },
          })
          if (!engine) setState("off")
        })
        .catch(() => setState("off"))
    }
    const idle = "requestIdleCallback" in window
    let handle = 0
    const schedule = () => {
      handle = idle ? window.requestIdleCallback(boot, { timeout: 1500 }) : window.setTimeout(boot, 300)
    }
    // The opening film gets the bandwidth first: the 3D (three.js and the model)
    // starts once the film can play through, the visitor starts scrolling, or
    // after 4 s, whichever is first. If the film is not loading, start now.
    // The film loads unless the visitor asked for less motion or data, or the
    // device is too weak (it then shows a still, and the 4 s fallback covers it).
    const film = document.querySelector<HTMLVideoElement>(".film-video")
    const quiet = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    let waiting = !!film && !quiet && film.readyState < 4
    const go = () => {
      if (!waiting) return
      waiting = false
      film?.removeEventListener("canplaythrough", go)
      window.removeEventListener("scroll", go)
      window.clearTimeout(fallback)
      schedule()
    }
    const fallback = waiting ? window.setTimeout(go, 4000) : 0
    if (waiting) {
      film!.addEventListener("canplaythrough", go)
      window.addEventListener("scroll", go, { passive: true })
    } else {
      schedule()
    }
    return () => {
      disposed = true
      waiting = false
      film?.removeEventListener("canplaythrough", go)
      window.removeEventListener("scroll", go)
      window.clearTimeout(fallback)
      if (idle) window.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
      engine?.dispose()
    }
  }, [])

  return (
    <div className="stage" data-state={state} aria-hidden="true">
      <div className="stage-glow" />
      <div ref={host} className="stage-canvas" />
      <div ref={labels}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="stage-callout">
            <span className="stage-callout-dot" />
            <span className="stage-callout-line" />
            <span className="stage-callout-text" data-callout-text />
          </div>
        ))}
      </div>
    </div>
  )
}
