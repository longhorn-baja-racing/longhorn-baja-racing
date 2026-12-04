"use client"

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react"
import { createPortal } from "react-dom"
import { asset } from "@/lib/site"
import { createLeaves, type ParticleLayer } from "./particles"
import type { ActiveSeason } from "./use-season"

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`

// Christmas week: a wire of lights, with a few baubles hanging here and there.
const wire = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="30" viewBox="0 0 200 30" preserveAspectRatio="none"><path d="M0 4 Q100 40 200 4" fill="none" stroke="#2a2622" stroke-width="2"/></svg>`)
const bulbs = Array.from({ length: 28 }, (_, i) => {
  const t = (i + 0.5) / 28
  const local = (t * 7) % 1
  return { left: t * 100, top: 4 + Math.sin(local * Math.PI) * 14, color: ["#ff3b30", "#fff4e0", "#34c759", "#ffcc33"][i % 4], delay: (i * 0.37) % 2.4 }
})
const baubles = [
  { left: 9, drop: 26, color: "#c62828" },
  { left: 31, drop: 40, color: "#d4a017" },
  { left: 58, drop: 30, color: "#2e7d32" },
  { left: 83, drop: 44, color: "#c62828" },
]

export default function SeasonalDecor({ active }: { active: ActiveSeason | null }) {
  const id = active?.season.id
  if (id === "autumn") return <AutumnVine />
  if (id === "christmas") return <ChristmasLights />
  return null
}

/** October: a garland along the header that drops leaves when shaken. */
function AutumnVine() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const layer = useRef<ParticleLayer | null>(null)
  const [bursts, setBursts] = useState(0)

  useEffect(() => {
    if (!canvas.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    layer.current = createLeaves(canvas.current)
    return () => {
      layer.current?.dispose()
      layer.current = null
    }
  }, [])

  function shake(event: MouseEvent<HTMLButtonElement>) {
    if (!layer.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = event.detail === 0 ? bounds.left + bounds.width / 2 : event.clientX
    layer.current.burst(x, bounds.top + bounds.height * 0.6)
    setBursts((n) => n + 1)
  }

  return (
    <>
      <button type="button" className="season-strip season-strip--autumn" aria-label="Shake the autumn vine to release leaves" title="Click to shake down some leaves" data-bursts={bursts} onClick={shake}
        style={{ "--garland-image": `url("${asset("/autumn/garland.webp")}")` } as CSSProperties}>
        <span className="season-vine" aria-hidden="true" />
      </button>
      {typeof document !== "undefined" && createPortal(<canvas ref={canvas} className="season-particles" aria-hidden="true" />, document.body)}
    </>
  )
}

/** Christmas week: a string of lights and baubles under the header, and a hat on the logo. */
function ChristmasLights() {
  return (
    <>
      <div className="season-strip season-strip--christmas" aria-hidden="true" style={{ "--wire-image": wire } as CSSProperties}>
        <span className="season-lights">
          {bulbs.map((b, i) => (
            <span key={i} className="season-bulb" style={{ left: `${b.left}%`, top: `${b.top}px`, "--bulb": b.color, animationDelay: `${-b.delay}s` } as CSSProperties} />
          ))}
          {baubles.map((b, i) => (
            <span key={i} className="season-bauble" style={{ left: `${b.left}%`, "--drop": `${b.drop}px`, "--bauble": b.color, animationDelay: `${-i * 0.9}s` } as CSSProperties} />
          ))}
        </span>
      </div>
      <svg className="season-hat" viewBox="0 0 40 30" aria-hidden="true">
        <path d="M6 22C9 11 18 3 29 5c4 1 6 5 5 9-3-3-7-4-10-2-4 3-6 7-8 12Z" fill="#c62828" />
        <rect x="3" y="20" width="22" height="7" rx="3.5" fill="#f5f5f5" transform="rotate(-8 14 23)" />
        <circle cx="34" cy="15" r="4" fill="#f5f5f5" />
      </svg>
    </>
  )
}
