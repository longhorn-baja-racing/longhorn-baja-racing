// Sponsors and partner organizations, grouped by tier in display order.
// Local logos live in public/sponsors/; remote logos must use a host allowed in next.config.ts.
//
// The sponsor wall shows each logo in full color on a white tile, underlined in
// the sponsor's brand `color` on hover. `mono` files (white logos made by
// `python3 scripts/sponsor-logos.py`) are kept for dark backgrounds.

export type SponsorTier = "tier1" | "tier2" | "tier3" | "tier4" | "tier5" | "partner"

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

// Tier names and amounts follow the sponsorship packet.
export const tiers: { id: SponsorTier; label: string }[] = [
  { id: "tier1", label: "Tier 1 (Title)" },
  { id: "tier2", label: "Tier 2" },
  { id: "tier3", label: "Tier 3" },
  { id: "tier4", label: "Tier 4" },
  { id: "tier5", label: "Tier 5" },
  { id: "partner", label: "Partner Organizations" },
]

export const sponsors: readonly Sponsor[] = [
  { name: "Rally Ready", logo: "rallyready.jpg", tier: "tier2", url: "https://rallyready.com", mono: "rallyready.png", color: "#f0a30a" },
  { name: "United Mechanical", logo: "united_mechanical.svg", tier: "tier3", mono: "united_mechanical.png", color: "#033a8a" },
  { name: "Oshcut", logo: "oshcut.svg", tier: "tier3", url: "https://www.oshcut.com", mono: "oshcut.png", color: "#ff5f00" },
  { name: "Carlstar", logo: "carlstar.png", tier: "tier3", url: "https://www.carlstar.com", mono: "carlstar.png", color: "#2f49c8" },
  { name: "SMG3", logo: "smg3.svg", tier: "tier4", url: "https://smg3.com", mono: "smg3.png", color: "#2d68b2" },
  { name: "Exemplary Builders", logo: "exemplary_builders.webp", tier: "tier4", url: "https://www.exemplarybuilders.com", mono: "exemplary_builders.png", color: "#0143fb" },
  { name: "Pentagono Design Services", logo: "pentagono.svg", tier: "tier4", url: "https://pentagonoservices.com", mono: "pentagono.png", color: "#1a1a1a" },
  { name: "Walker Department of Mechanical Engineering", logo: "walker_department.svg", tier: "tier4", url: "https://www.me.utexas.edu", mono: "walker_department.png", color: "#bf5700" },
  { name: "SCCA", logo: "scca.avif", tier: "tier4", url: "https://lonestarscca.org", mono: "scca.png", color: "#d7282f" },
  { name: "Elgin Fresh Market", logo: "elgin_fresh_market.png", tier: "tier5", url: "https://www.elginfreshmarket.com", mono: "elgin_fresh_market.png", color: "#f68b1f" },
  { name: "Fresca MGMT", logo: "fresca.svg", tier: "tier5", mono: "fresca.png", color: "#108549" },
  { name: "Fox", logo: "fox.svg", tier: "tier5", url: "https://ridefox.com/pages/baja-sae", mono: "fox.png", color: "#fa6400" },
  { name: "Xometry", logo: "xometry.svg", tier: "tier5", url: "https://www.xometry.com", mono: "xometry.png", color: "#0e6cf1" },
  { name: "Solidworks", logo: "solidworks.avif", tier: "tier5", url: "https://my.solidworks.com", mono: "solidworks.png", color: "#e2231a" },
  { name: "Ansys", logo: "ansys.avif", tier: "tier5", url: "https://www.ansys.com", mono: "ansys.png", color: "#ffb71b" },
  { name: "Umatek", logo: "umatek.avif", tier: "tier5", url: "https://www.umatek.com", mono: "umatek.png", color: "#e8402a" },
  { name: "Longhorn Sim Racing", logo: "https://www.longhornsimracing.org/brand/logos/white_logo2.png", tier: "partner", url: "https://www.longhornsimracing.org", invert: true, color: "#bf5700" },
  { name: "LCC", logo: "lcc.avif", tier: "partner", url: "https://texaslcc.com", mono: "lcc.png", color: "#8f9fc4" },
]
