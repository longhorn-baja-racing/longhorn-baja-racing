// Content published from the LBR Hub (team leads, sponsors, contact details).
// scripts/hub-content.mjs fetches and validates it before each build and writes
// .hub-content/site-content.json; this reads that file on the server at build
// time. When the file is missing (hub unreachable, HUB_CONTENT=off, local dev
// without a fetch), callers fall back to the committed defaults.
//
// Server-only: uses fs. Never import this from a "use client" module.

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

export type HubLead = {
  name: string
  role: string
  /** Local path under public/, for example /hub-content/abc-photo.webp. */
  image: `/${string}` | null
  focus: string | null
  leadership: boolean
}

export type HubSponsor = {
  name: string
  tier: "title" | "gold" | "bronze" | "general" | "partner"
  url: string | null
  color: string
  /** Local path under public/. */
  logo: `/${string}`
  /** The logo in white on transparent, local path under public/, or null. */
  logoMono: `/${string}` | null
  invert: boolean
}

export type HubContent = {
  version: number
  publishedAt: string | null
  contact: {
    email: string
    applyUrl: string
    sponsorPacketUrl: string
    instagramUrl: string | null
    linkedinUrl: string | null
    githubUrl: string | null
  }
  leads: HubLead[]
  sponsors: HubSponsor[]
}

function load(): HubContent | null {
  const file = join(process.cwd(), ".hub-content", "site-content.json")
  if (!existsSync(file)) return null
  try {
    const data = JSON.parse(readFileSync(file, "utf8")) as HubContent
    if (!data?.contact || !Array.isArray(data.leads) || !Array.isArray(data.sponsors)) return null
    return data
  } catch {
    return null
  }
}

/** The validated hub content for this build, or null to use the defaults. */
export const hubContent: HubContent | null = load()
