import type { ReactNode } from "react"
import { asset, siteConfig } from "@/lib/site"

/*
  Studio renders of the car on the light page. The two whole-car shots are cut
  off on one side; that side sits against the edge of the screen, so the car
  reads as driving in from outside the page (and, where the browser can tie an
  animation to scrolling, it slides in from that edge). No heading: the pictures
  speak for themselves. Every image is a cutout with a transparent background,
  rendered from the team's CAD model (public/car/stills/).
*/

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
    <section id="studio" className="section section--studio" aria-label="Studio renders of the car">
      <Bleed side="left" name="car-fl-34" alt="Studio render of the car from the front left, low, with the roll cage, front suspension, and nose in view">
        <h2 className="bleed-title">Help build the next one</h2>
        <p>Members take the car from concept and CAD through fabrication, testing, and competition.</p>
        <a className="text-link" href={siteConfig.applyUrl} target="_blank" rel="noopener noreferrer">Apply to the team <Arrow /></a>
      </Bleed>

      <Bleed side="right" name="car-rl" alt="Studio render of the car from the rear left, with the engine, rear suspension, and side panel in view">
        <h2 className="bleed-title">Put your name on it</h2>
        <p>Our sponsorship packet has the details on partnering with the team.</p>
        <a className="text-link" href={siteConfig.sponsorUrl} target="_blank" rel="noopener noreferrer">View the sponsorship packet <Arrow /></a>
      </Bleed>
    </section>
  )
}
