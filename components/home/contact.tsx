import SectionIntro from "@/components/site/section-intro"
import { siteConfig } from "@/lib/site"
import Arrow from "@/components/site/arrow"

export default function Contact() {
  return (
    <section id="contact" className="section section--contact" aria-labelledby="contact-title">
      <div className="shell">
        <SectionIntro
          id="contact-title"
          title="Join or contact the team"
        />
        <div className="contact-grid">
          <article className="contact-card contact-card--primary reveal">
            <p className="eyebrow eyebrow--plain">For students</p>
            <h3 className="contact-title">Join the team</h3>
            <p>Interested in designing, building, testing, or supporting the vehicle? Tell us about yourself through the team application.</p>
            <a className="button button--light" href={siteConfig.applyUrl} target="_blank" rel="noopener noreferrer">Apply to Longhorn Baja <Arrow /></a>
          </article>
          <article className="contact-card reveal">
            <p className="eyebrow eyebrow--plain">Contact</p>
            <h3 className="contact-title">Email the team</h3>
            <p>For questions about the team, sponsorship, or working together, email Longhorn Baja Racing.</p>
            <a className="contact-email" href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>
            <a className="text-link" href={siteConfig.sponsorUrl} target="_blank" rel="noopener noreferrer">View sponsorship information <Arrow /></a>
          </article>
        </div>
      </div>
    </section>
  )
}
