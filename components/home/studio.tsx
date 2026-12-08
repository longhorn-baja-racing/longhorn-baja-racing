import Image from "next/image"
import type { ReactNode } from "react"
import SectionIntro from "@/components/site/section-intro"
import { asset, siteConfig } from "@/lib/site"

/*
  Studio renders of the car on the light page. The two whole-car shots are cut
  off on one side; that side sits against the edge of the screen, so the car
  reads as driving in from outside the page (and, where the browser can tie an
  animation to scrolling, it slides in from that edge). Between them, a row of
  wheel and corner details. Every image is a cutout with a transparent
  background, rendered from the team's CAD model (public/car/stills/).
*/

const details = [
  { src: "/car/stills/wheel-fl.webp", width: 900, height: 899, alt: "Studio render of the front left wheel and tire, seen from the side", caption: "Front wheel" },
  { src: "/car/stills/wheel-fl-34.webp", width: 900, height: 1213, alt: "Studio render of the front left corner: wheel, upright, control arms, and shock", caption: "Front corner" },
  { src: "/car/stills/wheel-rear.webp", width: 900, height: 920, alt: "Studio render of a rear wheel with its trailing arm and shock", caption: "Rear corner" },
  { src: "/car/stills/tread.webp", width: 900, height: 1146, alt: "Close studio render of the tire tread", caption: "Tread" },
]

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

function Bleed({ side, name, alt, children }: { side: "left" | "right"; name: string; alt: string; children: ReactNode }) {
  return (
    <div className={`bleed bleed--${side}`}>
      <figure className="bleed-art">
        <picture>
          <source media="(max-width: 639px)" srcSet={asset(`/car/stills/${name}-1000.webp`)} />
          <img src={asset(`/car/stills/${name}.webp`)} alt={alt} width={1800} height={1663} loading="lazy" decoding="async" />
        </picture>
      </figure>
      <div className="bleed-copy reveal">{children}</div>
    </div>
  )
}

export default function Studio() {
  return (
    <section id="studio" className="section section--studio" aria-labelledby="studio-title">
      <div className="shell">
        <SectionIntro id="studio-title" title="Up close" lede="Studio renders of the 2026-27 car, made from the team's CAD model." />
      </div>

      <Bleed side="left" name="car-fl-34" alt="Studio render of the car from the front left, low, with the roll cage, front suspension, and nose in view">
        <h3 className="bleed-title">Help build the next one</h3>
        <p>Members take the car from concept and CAD through fabrication, testing, and competition.</p>
        <a className="text-link" href={siteConfig.applyUrl} target="_blank" rel="noopener noreferrer">Apply to the team <Arrow /></a>
      </Bleed>

      <div className="shell">
        <ul className="studio-details">
          {details.map((d) => (
            <li key={d.src}>
              <figure className="studio-shot">
                <div className="studio-shot-art">
                  <Image src={asset(d.src)} alt={d.alt} width={d.width} height={d.height} sizes="(max-width: 959px) 46vw, 300px" />
                </div>
                <figcaption>{d.caption}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>

      <Bleed side="right" name="car-rl" alt="Studio render of the car from the rear left, with the engine, rear suspension, and side panel in view">
        <h3 className="bleed-title">Put your name on it</h3>
        <p>Our sponsorship packet has the details on partnering with the team.</p>
        <a className="text-link" href={siteConfig.sponsorUrl} target="_blank" rel="noopener noreferrer">View the sponsorship packet <Arrow /></a>
      </Bleed>
    </section>
  )
}
