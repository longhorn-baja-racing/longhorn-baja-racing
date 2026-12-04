"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Sticky full-screen canvas behind the hero and subteam sections. three.js
 * loads in its own chunk after the page is interactive, so text and images
 * paint first. Without WebGL, or when frames run too slowly, the page keeps
 * its static glow background. `?3d=off` skips the scene and `?3d=force` runs it
 * even on a software renderer (both for testing).
 */
export default function Stage() {
  const host = useRef<HTMLDivElement>(null)
  const callout = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<"idle" | "ready" | "off">("idle")

  useEffect(() => {
    const el = host.current
    const track = el?.closest<HTMLElement>("[data-scene-track]")
    if (!el || !track) return
    let disposed = false
    let engine: { dispose: () => void; jump: () => void } | null = null
    // Easter egg: typing the car number sends it over a jump.
    let typed = ""
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest("input, textarea, select, [contenteditable]")) return
      typed = (typed + e.key).slice(-3)
      if (typed === "185") engine?.jump()
    }
    window.addEventListener("keydown", onKey)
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
            callout: callout.current,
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
    const handle = idle ? window.requestIdleCallback(boot, { timeout: 1500 }) : window.setTimeout(boot, 300)
    return () => {
      disposed = true
      if (idle) window.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
      engine?.dispose()
      window.removeEventListener("keydown", onKey)
    }
  }, [])

  // Lets the page show 3D-only touches (the footer's easter-egg hint).
  useEffect(() => {
    document.documentElement.dataset.scene = state
    return () => { delete document.documentElement.dataset.scene }
  }, [state])

  return (
    <div className="stage" data-state={state} aria-hidden="true">
      <div className="stage-glow" />
      <div ref={host} className="stage-canvas" />
      <div ref={callout} className="stage-callout">
        <span className="stage-callout-dot" />
        <span className="stage-callout-line" />
        <span className="stage-callout-text" data-callout-text />
      </div>
    </div>
  )
}
