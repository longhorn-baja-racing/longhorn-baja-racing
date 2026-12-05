# Leads, sponsors, and contact details from the LBR Hub

Officers edit team leads, sponsors, and the site's contact details in the LBR Hub
(hub.longhornbajaracing.com) instead of editing code. This site picks up the latest
published version every time it builds.

## How it flows

1. Someone publishes in the hub. The hub saves a numbered snapshot and starts a run of
   this repo's "Website CI" workflow on `main` (a `workflow_dispatch`).
2. `npm run build` first runs `scripts/hub-content.mjs` (the npm `prebuild` step). It
   downloads the published JSON and every photo and logo it references:
   - `.hub-content/site-content.json`: the checked content, with image paths made local
   - `public/hub-content/`: the photos and logos (copied into the export like any public file)

   Both are gitignored.
3. `lib/hub-content.ts` reads that file during the build. `lib/members.ts`,
   `lib/sponsors.ts`, and `lib/contact.ts` use it when it is there.
4. The normal CI checks and browser tests run against the result, then it deploys.

## Fallback

If the hub cannot be reached, answers with an error, or sends anything that fails the
checks, the script prints a warning, deletes any old output, and exits successfully. The
build then uses the values committed in `lib/members.ts` (`defaultLeads`),
`lib/sponsors.ts` (`defaultSponsors`), and `lib/site.ts`. The checks are all or nothing:
one bad entry or image means none of the hub content is used for that build.

What the script checks:

- the JSON is at most 1 MB, `schema` is 1, and there is at least one lead and one sponsor
  (at most 200 of each);
- text fields have sane lengths and no control characters; links are http(s); the email
  looks like an email; colors are `#rrggbb`; photo focus looks like `50% 30%`;
- images are downloaded only from the same origin as the content URL, with a
  webp/png/jpg/avif/svg file name, at most 5 MB each, and must actually be that type.
  SVGs containing scripts, event handlers, or embedded documents are refused, since they
  are served from this site's own domain;
- every request times out after 15 seconds and redirects are refused.

Sponsors with a white-on-transparent logo (`logoMono`) use it on the dark sponsor wall.
Without one, the site whitens the color logo with a CSS filter, as before. Logos with a
solid background need a `logoMono`, or they show as a white box.

## Settings

| Name | Where | Default |
| --- | --- | --- |
| `HUB_CONTENT_URL` | Repository variable (Settings > Secrets and variables > Actions > Variables), passed to the build by `.github/workflows/nextjs.yml` | `https://hub.longhornbajaracing.com/api/public/site-content` |
| `HUB_CONTENT=off` | Environment, for local builds | Fetch is on |

Locally, `npm run build` fetches too. `npm run hub:content` fetches without building (so
`npm run dev` shows the hub version); delete `.hub-content/` to go back to the defaults.

## What the hub needs

To start a rebuild, the hub calls:

```
POST https://api.github.com/repos/longhorn-baja-racing/longhorn-baja-racing/actions/workflows/nextjs.yml/dispatches
Authorization: Bearer <token>
Accept: application/vnd.github+json
{"ref": "main"}
```

The token should be a fine-grained personal access token (or GitHub App token) limited to
this repository with **Actions: Read and write** and nothing else. A run takes several
minutes because it runs the full test suite before deploying.

## Updating the defaults

When the hub's content has settled, it is worth copying it back into `lib/` (and the
images into `public/members/` and `public/sponsors/`) so the fallback stays close to what
is live.
