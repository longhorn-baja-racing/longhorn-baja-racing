// Contact details shown across the site: from the LBR Hub when the build got
// its content (see lib/hub-content.ts), else the defaults in lib/site.ts.
// Server-only (reads the hub content file); client components get these as props.

import { hubContent } from "./hub-content"
import { siteConfig } from "./site"

export type Social = { label: "Instagram" | "LinkedIn" | "GitHub"; href: string }

const defaultSocials: Social[] = [
  { label: "Instagram", href: "https://www.instagram.com/longhornbajaracing/" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/longhorn-baja-racing/" },
  { label: "GitHub", href: "https://github.com/longhorn-baja-racing" },
]

function hubSocials(c: NonNullable<typeof hubContent>["contact"]): Social[] {
  const out: Social[] = []
  if (c.instagramUrl) out.push({ label: "Instagram", href: c.instagramUrl })
  if (c.linkedinUrl) out.push({ label: "LinkedIn", href: c.linkedinUrl })
  if (c.githubUrl) out.push({ label: "GitHub", href: c.githubUrl })
  return out
}

const hub = hubContent?.contact

export const contact = {
  email: hub?.email ?? siteConfig.email,
  applyUrl: hub?.applyUrl ?? siteConfig.applyUrl,
  sponsorUrl: hub?.sponsorPacketUrl ?? siteConfig.sponsorUrl,
  socials: hub ? hubSocials(hub) : defaultSocials,
}
