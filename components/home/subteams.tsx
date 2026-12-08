"use client"

import Image from "next/image"
import { useEffect, useState, type CSSProperties } from "react"
import { asset } from "@/lib/site"
import { subteams } from "@/lib/subteams"

/*
  The subteams as a numbered index under About, like a car maker's model menu.
  One team is open at a time: on wide screens its photo and details sit beside
  the list (hovering a name opens it too); on phones they open under the name.
  Each name is a button with the team's id, so links like /#chassis still land
  on it and open it.
*/

const wide = () => window.matchMedia("(min-width: 960px)").matches
const num = (i: number) => String(i + 1).padStart(2, "0")

export default function Subteams() {
  const [open, setOpen] = useState(0)

  useEffect(() => {
    const fromHash = () => {
      const i = subteams.findIndex((s) => `#${s.id}` === window.location.hash)
      if (i >= 0) setOpen(i)
    }
    fromHash()
    window.addEventListener("hashchange", fromHash)
    return () => window.removeEventListener("hashchange", fromHash)
  }, [])

  return (
    <section id="subteams" className="section section--alt section--teams" aria-labelledby="subteams-title">
      <div className="shell">
        <h2 id="subteams-title" className="teams-title">Subteams</h2>
        <div className="teams" style={{ "--rows": subteams.length } as CSSProperties}>
          {subteams.map((s, i) => {
            const isOpen = i === open
            return (
              <div key={s.id} className="teams-item">
                <h3 className="teams-heading">
                  <button
                    type="button"
                    id={s.id}
                    className="teams-button"
                    aria-expanded={isOpen}
                    aria-controls={`${s.id}-detail`}
                    onClick={() => setOpen(i)}
                    onPointerEnter={(e) => { if (e.pointerType === "mouse" && wide()) setOpen(i) }}
                  >
                    <span className="teams-num" aria-hidden="true">{num(i)}</span>
                    <span className="teams-name">{s.title}</span>
                    <span className="teams-desc">{s.description}</span>
                  </button>
                </h3>
                {isOpen && (
                  <div id={`${s.id}-detail`} className="teams-detail" role="region" aria-labelledby={s.id}>
                    <div className="teams-media">
                      {s.image ? (
                        <Image src={asset(s.image)} alt={s.imageAlt ?? ""} width={880} height={480} sizes="(max-width: 959px) 92vw, 640px" />
                      ) : (
                        <div className="teams-mark" aria-hidden="true">
                          <span className="teams-mark-num">{num(i)}</span>
                          <span className="teams-mark-name">{s.title}</span>
                        </div>
                      )}
                    </div>
                    <p className="teams-details">{s.details}</p>
                    {s.caption && <p className="teams-caption">{s.caption}</p>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
