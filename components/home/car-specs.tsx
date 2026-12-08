import Image from "next/image"
import SectionIntro from "@/components/site/section-intro"
import { asset } from "@/lib/site"
import { carDims, carGeometry as g, drawingFrames, inches, millimeters, specRows } from "@/lib/car-specs"

type Frame = readonly [number, number, number, number]

// SVG user units are meters; the y axis is flipped so up is up.
const viewBox = ([l, r, b, t]: Frame) => `${l} ${-t} ${r - l} ${t - b}`
const label = (m: number) => `${inches(m)} (${millimeters(m)})`
const avg = (a: number, b: number) => (a + b) / 2

/** Horizontal dimension: extension lines down from `from` heights, a line at `y`, ticks, and a label. */
function HDim({ x1, x2, y, from1, from2, text }: { x1: number; x2: number; y: number; from1: number; from2: number; text: string }) {
  const t = 0.022
  return (
    <g className="dim">
      <line className="dim-ext" x1={x1} y1={-from1} x2={x1} y2={-y + 0.03} />
      <line className="dim-ext" x1={x2} y1={-from2} x2={x2} y2={-y + 0.03} />
      <line x1={x1} y1={-y} x2={x2} y2={-y} />
      <line x1={x1 - t} y1={-y + t} x2={x1 + t} y2={-y - t} />
      <line x1={x2 - t} y1={-y + t} x2={x2 + t} y2={-y - t} />
      <text x={avg(x1, x2)} y={-y - 0.03} textAnchor="middle">{text}</text>
    </g>
  )
}

/** Vertical dimension at `x` from y1 to y2, with the label turned to read upward. */
function VDim({ x, y1, y2, from, text }: { x: number; y1: number; y2: number; from: number; text: string }) {
  const t = 0.022
  return (
    <g className="dim">
      <line className="dim-ext" x1={from} y1={-y2} x2={x + 0.03} y2={-y2} />
      <line x1={x} y1={-y1} x2={x} y2={-y2} />
      <line x1={x - t} y1={-y1 + t} x2={x + t} y2={-y1 - t} />
      <line x1={x - t} y1={-y2 + t} x2={x + t} y2={-y2 - t} />
      <text x={x - 0.03} y={-avg(y1, y2)} textAnchor="middle" transform={`rotate(-90 ${x - 0.03} ${-avg(y1, y2)})`}>{text}</text>
    </g>
  )
}

function Ground({ frame }: { frame: Frame }) {
  return <line className="dim-ground" x1={frame[0] + 0.05} y1={0} x2={frame[1] - 0.05} y2={0} />
}

export default function CarSpecs() {
  const side = drawingFrames.side, front = drawingFrames.front
  const frontX = avg(g.wheels.fl[0], g.wheels.fr[0]), rearX = avg(g.wheels.rl[0], g.wheels.rr[0])
  const hub = avg(g.wheels.fl[1], g.wheels.rl[1])
  return (
    <section id="dimensions" className="section section--sheet" aria-labelledby="dimensions-title">
      <div className="shell">
        <SectionIntro
          id="dimensions-title"
          title="Vehicle dimensions"
          lede="Measured from the team's CAD model of the 2026-27 car."
        />
        <div className="drawings">
          <figure className="drawing drawing--side">
            <div className="drawing-art">
              <Image src={asset("/car/side.webp")} alt="Side elevation line drawing of the 2026-27 car" width={1824} height={1370} sizes="(max-width: 959px) 92vw, 720px" />
              <svg viewBox={viewBox(side)} aria-hidden="true">
                <Ground frame={side} />
                <HDim x1={rearX} x2={frontX} y={-0.14} from1={hub} from2={hub} text={label(carDims.wheelbase)} />
                <HDim x1={g.min[0]} x2={g.max[0]} y={-0.33} from1={0.25} from2={0.25} text={label(carDims.length)} />
                <VDim x={1.36} y1={0} y2={g.max[1]} from={0.2} text={label(carDims.height)} />
              </svg>
            </div>
            <figcaption>Side elevation</figcaption>
          </figure>
          <figure className="drawing drawing--front">
            <div className="drawing-art">
              <Image src={asset("/car/front.webp")} alt="Front elevation line drawing of the 2026-27 car" width={1216} height={1370} sizes="(max-width: 959px) 22rem, 480px" />
              <svg viewBox={viewBox(front)} aria-hidden="true">
                <Ground frame={front} />
                <HDim x1={-g.wheels.fl[2]} x2={-g.wheels.fr[2]} y={-0.14} from1={hub} from2={hub} text={label(carDims.frontTrack)} />
                <HDim x1={-g.max[2]} x2={-g.min[2]} y={-0.33} from1={0.25} from2={0.25} text={label(carDims.width)} />
              </svg>
            </div>
            <figcaption>Front elevation</figcaption>
          </figure>
        </div>
        <dl className="spec-table">
          {specRows.map((row) => (
            <div key={row.label} className="spec-row">
              <dt>{row.label}</dt>
              <dd><span className="spec-in">{inches(row.value)}</span> <span className="spec-mm">{millimeters(row.value)}</span></dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
