/**
 * Racing-tape band of team facts between the 3D walkthrough and the team. The
 * text repeats so the loop is seamless; it is decorative (everything it says
 * is on the page already), so screen readers skip it.
 */
const facts = ["Car #185", "Baja SAE", "The University of Texas at Austin", "Ten subteams", "Designed, built, and raced by students", "Austin, Texas", "Hook 'em"]

export default function Ticker() {
  const run = facts.flatMap((fact) => [fact, "///"])
  return (
    <div className="ticker-wrap" aria-hidden="true">
      <div className="ticker">
        <div className="ticker-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="ticker-run">
              {run.map((item, i) => <span key={i} className={item === "///" ? "ticker-sep" : undefined}>{item}</span>)}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
