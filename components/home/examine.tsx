import Arrow from "@/components/site/arrow"
import { getSubteam, type SubteamId } from "@/lib/subteams"

// The car, taken apart in zero g as the page scrolls. Each chapter anchors a
// camera shot (components/scene/shots.ts) and names the subteam that owns the
// system; the one-line descriptions are the subteams' own.
const chapters: { shot: string; team: SubteamId; title: string; text?: string }[] = [
  { shot: "chassis", team: "chassis", title: "Frame" },
  { shot: "powertrain", team: "powertrain", title: "Kohler CH440, CVT, and gearbox" },
  { shot: "dynamics", team: "dynamics", title: "Suspension", text: "Upper and lower control arms up front, trailing arms in the rear." },
  { shot: "ergonomics", team: "ergonomics", title: "Cockpit" },
  { shot: "electronics", team: "electronics", title: "Brake light" },
]

export default function Examine() {
  return (
    <section id="car" className="examine on-dark" data-scene-section aria-labelledby="car-title">
      <div className="examine-open" data-shot="float">
        <div className="shell">
          <p className="examine-kicker">2026-27</p>
          <h2 id="car-title" className="display">The car</h2>
        </div>
      </div>
      <div className="examine-beat" data-shot="apart">
        <div className="shell">
          <p className="display display--sm">Taken apart</p>
        </div>
      </div>
      <ol className="chapters">
        {chapters.map((c) => {
          const team = getSubteam(c.team)
          return (
            <li key={c.shot} className="chapter" data-shot={c.shot}>
              <div className="shell">
                <article className="chapter-copy" aria-labelledby={`chapter-${c.shot}`}>
                  <p className="chapter-team">{team.title}</p>
                  <h3 id={`chapter-${c.shot}`} className="chapter-title">{c.title}</h3>
                  <p className="chapter-text">{c.text ?? team.description}</p>
                </article>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="examine-close" data-shot="together">
        <div className="shell">
          <p className="display display--sm">Designed and built by students</p>
          <a className="text-link text-link--light" href="#subteams">Meet the subteams <Arrow /></a>
        </div>
      </div>
    </section>
  )
}
