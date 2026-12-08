"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { asset } from "@/lib/site"
import { subteams } from "@/lib/subteams"

/*
  The subteams as one slim strip: a small photo (or a monogram where a team has
  none), the name, and its one line. It scrolls sideways, by touch, trackpad,
  keyboard, or the arrow buttons, so it never takes more than a band of the page.
*/
/** The strip shows square 192 px crops of the subteam photos (public/subteams/thumbs/). */
const thumb = (image: string) => image.replace("/subteams/", "/subteams/thumbs/")

export default function Subteams() {
  const rail = useRef<HTMLUListElement>(null)
  const [ends, setEnds] = useState({ start: true, end: false })

  useEffect(() => {
    const el = rail.current
    if (!el) return
    const update = () => setEnds({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4 })
    update()
    el.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      el.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  const step = (dir: 1 | -1) => {
    const el = rail.current
    if (!el) return
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: smooth ? "smooth" : "auto" })
  }

  return (
    <section id="subteams" className="section section--sliver" aria-labelledby="subteams-title">
      <div className="shell sliver">
        <div className="sliver-head">
          <h2 id="subteams-title" className="sliver-title">Subteams</h2>
          <div className="sliver-nav">
            <button type="button" className="sliver-step" onClick={() => step(-1)} disabled={ends.start} aria-label="Previous subteams">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
            </button>
            <button type="button" className="sliver-step" onClick={() => step(1)} disabled={ends.end} aria-label="More subteams">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
            </button>
          </div>
        </div>
        <ul ref={rail} className="team-rail" tabIndex={0} aria-labelledby="subteams-title" data-start={ends.start ? "" : undefined} data-end={ends.end ? "" : undefined}>
          {subteams.map((s) => (
            <li key={s.id} id={s.id} className="team-card">
              <div className="team-card-image">
                {s.image ? (
                  <Image src={asset(thumb(s.image))} alt={s.imageAlt ?? ""} width={192} height={192} />
                ) : (
                  <span className="team-card-mark" aria-hidden="true">{s.title.slice(0, 1)}</span>
                )}
              </div>
              <div className="team-card-text">
                <h3 className="team-card-title">{s.title}</h3>
                <p>{s.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
