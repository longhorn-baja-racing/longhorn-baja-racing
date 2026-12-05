## Website for Longhorn Baja Racing - LBR
The University of Texas at Austin Baja SAE Team Official Website

### How the site is organized

- `/` is one long page: hero, About, Subteams, Team, Sponsors, Merch, Calendar, and Join.
  The navigation scrolls to each section. The old `/about/`, `/subteams/`, `/members/`,
  `/sponsors/`, and `/contact/` pages forward to their section on the home page.
- `/merch/` (full catalog) and `/calendar/` (full agenda) are standalone pages.
- Content lives in `lib/`: `site.ts` (links, email, sections), `subteams.ts`, `members.ts`,
  `sponsors.ts`, and `merch.ts`. Edit those files to update the site.
- Team leads (names, roles, photos), sponsors (tiers, order, logos), and contact details are
  normally edited in the LBR Hub. Each build pulls the latest published version, and the
  values in `lib/` are only the fallback. See [docs/HUB-CONTENT.md](docs/HUB-CONTENT.md).

### 3D scene

`components/scene/` holds the three.js scene behind the hero and the subteam walkthrough.
`shots.ts` defines one camera shot per subteam; each step on the page has a matching
`data-shot` attribute. three.js loads after the page is interactive, renders only while
its sections are on screen, lowers its resolution on slow devices, and is skipped on
machines without a GPU. Add `?3d=force` to the URL to run it anyway.

### Seasonal decorations

`lib/seasons.ts` lists the seasonal treats: falling leaves and a garland in October, and
Christmas lights, baubles, and a Santa hat on the logo from December 18 to 25. Every other
day the site is plain. Each switches on and off by itself, and `npm run test:hub` fails if
any window runs longer than 31 days. Preview with `?season=autumn` or `?season=christmas`;
`?season=off` hides them.
