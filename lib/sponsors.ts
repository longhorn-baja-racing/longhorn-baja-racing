// Sponsors and partner organizations, grouped by tier in display order.
// Local logos live in public/sponsors/; remote logos must use a host allowed in next.config.ts.
//
// The sponsor wall shows each logo in full color on a white tile, underlined in
// the sponsor's brand `color` on hover. `mono` files (white logos made by
// `python3 scripts/sponsor-logos.py`) are kept for dark backgrounds.

export type SponsorTier = "title" | "gold" | "bronze" | "general" | "partner"

export type Sponsor = {
  name: string
  logo: string
  tier: SponsorTier
  url?: string
  /** File in public/sponsors/mono/: the logo in white on transparent. */
  mono?: string
  /** Brand color for the tile's hover underline (taken from the logo). */
  color: string
  /** The logo itself is white, so the light tile shows it inverted. */
  invert?: boolean
}

export const tiers: { id: SponsorTier; label: string }[] = [
  { id: "title", label: "Title Sponsor" },
  { id: "gold", label: "Gold Sponsor" },
  { id: "bronze", label: "Bronze Sponsors" },
  { id: "general", label: "General Sponsors" },
  { id: "partner", label: "Partner Organizations" },
]

export const sponsors: readonly Sponsor[] = [
  { name: "Renesas", logo: "renesas.avif", tier: "title", url: "https://www.renesas.com/en", mono: "renesas.png", color: "#3b52c4" },
  { name: "Rally Ready", logo: "rallyready.jpg", tier: "gold", url: "https://rallyready.com", mono: "rallyready.png", color: "#f0a30a" },
  { name: "Walker Department of Mechanical Engineering", logo: "walker_department.svg", tier: "bronze", url: "https://www.me.utexas.edu", mono: "walker_department.png", color: "#bf5700" },
  { name: "SCCA", logo: "scca.avif", tier: "bronze", url: "https://lonestarscca.org", mono: "scca.png", color: "#d7282f" },
  { name: "United Mechanical", logo: "united_mechanical.avif", tier: "bronze", mono: "united_mechanical.png", color: "#2251a8" },
  { name: "Oshcut", logo: "oshcut.png", tier: "bronze", url: "https://www.oshcut.com", mono: "oshcut.png", color: "#ff5a1f" },
  { name: "Carlstar", logo: "carlstar.png", tier: "bronze", url: "https://www.carlstar.com", mono: "carlstar.png", color: "#2f49c8" },
  { name: "Makistry", logo: "makistry_logo.avif", tier: "general", url: "https://makistry.com", mono: "makistry_logo.png", color: "#4d7f7c" },
  { name: "Solidworks", logo: "solidworks.avif", tier: "general", url: "https://my.solidworks.com", mono: "solidworks.png", color: "#e2231a" },
  { name: "Ansys", logo: "ansys.avif", tier: "general", url: "https://www.ansys.com", mono: "ansys.png", color: "#ffb71b" },
  { name: "Umatek", logo: "umatek.avif", tier: "general", url: "https://www.umatek.com", mono: "umatek.png", color: "#e8402a" },
  { name: "AFCO Racing", logo: "afco.png", tier: "general", url: "https://afcoracing.com", mono: "afco.png", color: "#1e9bd7" },
  { name: "Longhorn Sim Racing", logo: "https://www.longhornsimracing.org/brand/logos/white_logo2.png", tier: "partner", url: "https://www.longhornsimracing.org", invert: true, color: "#bf5700" },
  { name: "LCC", logo: "lcc.avif", tier: "partner", url: "https://texaslcc.com", mono: "lcc.png", color: "#8f9fc4" },
]
