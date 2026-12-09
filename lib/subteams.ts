// Single source of truth for the team's subteams. Public metadata only:
// never put access codes, protected resource links, or other secrets here.

export const subteamIds = [
  "powertrain",
  "dynamics",
  "chassis",
  "ergonomics",
  "simval",
  "manufacturing",
  "electronics",
  "firmware",
  "software",
  "media",
  "business",
] as const

export type SubteamId = (typeof subteamIds)[number]

export type Subteam = {
  /** Stable slug. Also used as the page anchor on /subteams/. */
  id: SubteamId
  title: string
  /** Short summary shown on the card. */
  description: string
  /** Longer text shown when the card is expanded. */
  details: string
  /** Photo path under public/, without the base path. Cards without one stay text-only. */
  image?: `/${string}`
  imageAlt?: string
  /** Short credit line shown over the image, where the card shows one. */
  caption?: string
  /** Inactive subteams stay typed and referenceable but are hidden from listings. */
  active: boolean
}

const subteamData: Record<SubteamId, Omit<Subteam, "id">> = {
  powertrain: {
    title: "Powertrain",
    description: "Getting power from the engine to the wheels.",
    details:
      "The Powertrain Subteam is responsible for designing, selecting, and integrating all components that " +
      "transmit power from the engine to the wheels, ensuring optimal performance, reliability, and efficiency.",
    image: "/subteams/powertrain.webp",
    imageAlt: "Engine, CVT, and rear shock on the team's 2025-26 car at competition",
    caption: "2025-26 car, engine bay",
    active: true,
  },
  dynamics: {
    title: "Dynamics",
    description: "Suspension, steering, and braking.",
    details:
      "The Dynamics Subteam focuses on the development of the vehicle's suspension, steering, and braking " +
      "capabilities, ensuring a safe driving experience for the driver while maximizing control on track.",
    image: "/subteams/dynamics.webp",
    imageAlt: "Team members working on the front suspension of the 2025-26 car in the pits at competition",
    caption: "Front suspension work in the pits",
    active: true,
  },
  chassis: {
    title: "Chassis",
    description: "Vehicle frame design and manufacturing.",
    details:
      "The Chassis Subteam designs, manufactures, and tests the vehicle's frame to ensure it is strong, " +
      "lightweight, and safe.",
    image: "/subteams/chassis.webp",
    imageAlt: "Three team members around a steel frame in the shop, one fitting an aluminum panel",
    caption: "Frame work in the shop",
    active: true,
  },
  ergonomics: {
    title: "Ergonomics",
    description: "Driver comfort and safety.",
    details:
      "The Ergonomics Subteam enhances the driver's comfort and ease of control to produce optimal performance " +
      "without sacrificing safety precautions or reliability.",
    image: "/subteams/ergonomics.webp",
    imageAlt: "A driver in the cockpit of the team's 2025-26 car, gloved hands on the steering wheel",
    caption: "2025-26 car, driver's seat",
    active: true,
  },
  simval: {
    title: "SimVal",
    description: "Simulation and validation: stress analysis, checked against data from the car.",
    details:
      "The SimVal Subteam analyzes parts in simulation before they are built, then checks those simulations " +
      "against data from the real car to confirm the designs hold up in competition.",
    image: "/subteams/simval.webp",
    imageAlt: "The team's telemetry tool replaying a run in 3D, with arrows showing the forces at each wheel",
    caption: "Forces at each wheel, replayed in 3D",
    active: true,
  },
  manufacturing: {
    title: "Manufacturing",
    description: "Machining, cutting, drilling, and welding the parts for the car.",
    details:
      "The Manufacturing Subteam turns the other subteams' designs into real metal parts, running the shop's " +
      "mills, lathes, and welders and making sure every part comes out matching its drawing.",
    image: "/subteams/manufacturing.webp",
    imageAlt: "A team member in a welding helmet and gloves TIG welding steel frame tubes",
    caption: "TIG welding a frame",
    active: true,
  },
  electronics: {
    title: "Electronics",
    description: "Telemetry, sensors, and electronics.",
    details:
      "The Electronics Subteam gathers information about the vehicle through the use of sensors and " +
      "ensures driver safety with brake lights and kill switches.",
    image: "/subteams/electronics.webp",
    imageAlt: "Render of the team's 2026-27 powertrain sensor circuit board",
    caption: "2026-27 powertrain board",
    active: true,
  },
  firmware: {
    title: "Firmware",
    description: "Code that runs on the car's circuit boards.",
    details:
      "The Firmware Subteam writes the code that runs on the car's circuit boards, reading the sensors and " +
      "passing data between boards over the CAN bus.",
    image: "/subteams/firmware.webp",
    imageAlt: "The team's firmware simulator showing every circuit board on the car running and talking over the CAN bus",
    caption: "Firmware simulator",
    active: true,
  },
  software: {
    title: "Software",
    description: "Data, telemetry, and team tools.",
    details:
      "The Software Subteam visualizes live sensor data and captures vehicle telemetry for simulation " +
      "analysis to enhance overall performance for future competition vehicles.",
    image: "/subteams/software.webp",
    imageAlt: "The team's telemetry dashboard showing engine speed, vehicle speed, and CVT speed gauges",
    caption: "Telemetry dashboard",
    active: true,
  },
  media: {
    title: "Media",
    description: "Photo, video, social media, and brand.",
    details:
      "The Media Subteam photographs and films the team, produces its posts and videos, and maintains a " +
      "consistent brand across everything the team publishes. Media took over from Public Relations.",
    image: "/subteams/media.webp",
    imageAlt: "The team at night around a rolling frame with a sign reading Wheels Down",
    caption: "Wheels down night",
    active: true,
  },
  business: {
    title: "Business",
    description: "Sponsors, finances, rules compliance, and travel.",
    details:
      "The Business Subteam manages sponsorships, the budget, compliance with the SAE rules, and travel to " +
      "competition for the car, equipment, and team. It now covers corporate relations and logistics.",
    image: "/subteams/business.webp",
    imageAlt: "The team in LBR shirts in front of a wall of sponsor logos on campus",
    caption: "The team at the sponsor wall",
    active: true,
  },
}

/** Every subteam, active or not, in display order. */
export const allSubteams: readonly Subteam[] = subteamIds.map((id) => ({ id, ...subteamData[id] }))

/** Active subteams in display order. */
export const subteams: readonly Subteam[] = allSubteams.filter((subteam) => subteam.active)

export function isSubteamId(value: unknown): value is SubteamId {
  return typeof value === "string" && (subteamIds as readonly string[]).includes(value)
}

export function getSubteam(id: SubteamId): Subteam {
  return { id, ...subteamData[id] }
}
