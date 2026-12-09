import type { CSSProperties } from "react"
import Image from "next/image"
import SectionIntro from "@/components/site/section-intro"
import { asset, siteConfig } from "@/lib/site"
import { sponsors, tiers, type Sponsor, type SponsorTier } from "@/lib/sponsors"
import Arrow from "@/components/site/arrow"

// Tier 1 and Tier 2 sponsors get the large tiles at the top.
const featuredTiers: SponsorTier[] = ["tier1", "tier2"]
const featured = sponsors.filter((s) => featuredTiers.includes(s.tier))
const tierLabel = (id: SponsorTier) => tiers.find((t) => t.id === id)?.label ?? id

/** A white tile with the sponsor's full-color logo, underlined in its brand color on hover. */
function Logo({ sponsor }: { sponsor: Sponsor }) {
  const src = sponsor.logo.startsWith("http") ? sponsor.logo : asset(`/sponsors/${sponsor.logo}`)
  const inner = (
    <>
      <span className="sponsor-logo" style={{ "--brand-color": sponsor.color } as CSSProperties}>
        <Image src={src} alt={sponsor.name} width={240} height={120} className={sponsor.invert ? "sponsor-invert" : undefined} />
      </span>
      <span className="sponsor-name">
        {sponsor.name}
        {sponsor.url && <span className="sponsor-arrow"><Arrow direction="up-right" /></span>}
      </span>
    </>
  )
  return sponsor.url ? (
    <a className="sponsor" href={sponsor.url} target="_blank" rel="noopener noreferrer">{inner}</a>
  ) : (
    <div className="sponsor">{inner}</div>
  )
}

export default function Sponsors() {
  return (
    <section id="sponsors" className="section section--alt" aria-labelledby="sponsors-title">
      <div className="shell">
        <SectionIntro
          id="sponsors-title"
          title="Our sponsors"
        />
        <ul className="sponsors-featured">
          {featured.map((s) => (
            <li key={s.name} className={`featured featured--${s.tier} reveal`}>
              <p className="featured-tier">{tierLabel(s.tier)}</p>
              <Logo sponsor={s} />
            </li>
          ))}
        </ul>
        <div className="tiers">
          {tiers.filter((t) => !featuredTiers.includes(t.id)).map((tier) => {
            const list = sponsors.filter((s) => s.tier === tier.id)
            if (!list.length) return null
            return (
              <div key={tier.id} className="tier reveal">
                <h3 className="tier-label">{tier.label}</h3>
                <ul className="tier-logos">
                  {list.map((s) => <li key={s.name}><Logo sponsor={s} /></li>)}
                </ul>
              </div>
            )
          })}
        </div>

        <div className="sponsor-cta on-dark reveal">
          <div>
            <p className="sponsor-cta-title">Sponsor Longhorn Baja Racing</p>
            <p className="sponsor-cta-text">Our sponsorship packet has the details on partnering with the team. For anything else, email us directly.</p>
          </div>
          <div className="sponsor-cta-actions">
            <a className="button button--primary" href={siteConfig.sponsorUrl} target="_blank" rel="noopener noreferrer">Become a Sponsor <Arrow /></a>
            <a className="button button--ghost" href={`mailto:${siteConfig.email}`}>Email the team</a>
          </div>
        </div>
      </div>
    </section>
  )
}
