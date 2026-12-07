# Contributing

This repository contains the Open Waters website and the workers behind its public APIs.

Every change follows the org-wide [rigor rules](https://github.com/openwatersio/.github/blob/main/docs/agents/rigor.md). The first of them: when something fails or looks wrong, find the cause and fix it there instead of working around it.

## Layout

- `website/` contains the Astro site and its React islands. Astro pages live in `website/src/pages/`, shared components in `website/src/components/`, and global styles in `website/src/styles/global.css`.
- `api/` contains the Express tides and currents API and its Cloudflare Worker entry point.
- `gateway/` owns `api.openwaters.io` and routes `/tides`, `/currents`, `/bathymetry`, and `/water-levels` requests to service-bound workers. It also serves a `Disallow: /` `robots.txt` on `api`, `tiles`, and `data.openwaters.io`.

## Setup and development

Use Node.js 22.23.4 or newer and npm.

```sh
npm ci
npm run dev
```

The website runs on `http://localhost:4321` and the tides API runs on `http://localhost:3001`. Run either one by itself with `npm run dev:website` or `npm run dev:api`.

Run `npm ci` again whenever a pull moves `package-lock.json`. A stale `node_modules` makes `astro check` report missing exports from a dependency, which reads as broken source rather than an old install, so `npm run build` checks the installed tree first and says so.

## Checks

Run `gh actions-lock` after adding, removing, or renaming a workflow or changing an action reference, and commit the generated lockfile with the workflow changes. Install it with `gh extension install github/gh-actions-lock`. Dependabot updates lockfile entries for action version bumps in onboarded workflows.

Run these before opening a pull request:

```sh
npm run build
npm test -w website
npm run build -w api
npm run check:gateway
```

Format website files with `npm run format -w website`. Husky and lint-staged format staged files before a commit.

## Website conventions

Use `.astro` components for static content and layout. Use React only for interactive islands, with the narrowest `client:*` directive that works. An island whose initial state depends on `new Date()` uses `client:only="react"`; server rendering a clock creates a hydration mismatch with the browser.

Use Tailwind classes and the semantic tokens defined in `website/src/styles/global.css`. The site has no light mode, so do not add `dark:` variants. Use `cn()` when classes are conditional or supplied by callers. Avoid inline styles.

Landing pages for Open Waters libraries live in this repository. A library that owns a section uses that section's index, such as `aiscast` at `website/src/pages/ais/index.astro` and `almanac` at `website/src/pages/sky/index.astro`. Other libraries use a page within their section, such as `slackwater` at `website/src/pages/tides/slackwater.astro`.

The AIS service is "Open Waters AIS" in prose, titles, and metadata. `aiscast` names the open-source server, its repository, CLI, and packages; use it only when the text is about the software. "AIS" remains the navigation label and section name, and the hostname remains `ais.openwaters.io`.

Tide and current station pages live on slackwater.xyz. `/tides/stations/` URLs redirect there by station id, using a map built from `@slackwater/database` routes in `website/src/utils/station-redirects.ts`. Its rule for which stations have a page mirrors slackwater.xyz's catalogue. Run `npm run check:station-redirects -w website` after bumping `@slackwater/database`, or when slackwater.xyz changes which stations it publishes; it compares the map with that site's sitemaps. When the bump is ahead of what slackwater.xyz has deployed, point it at that site's preview with `SLACKWATER_ORIGIN=https://pr-NNN-slackwater-xyz.brandon-782.workers.dev`.

Link to slackwater.xyz with `slackwaterLink(path, placement)` from `website/src/utils/slackwater-link.ts`, not a bare URL. Plausible on slackwater.xyz only sees the referring domain, so the UTM tags it adds are what tell one openwaters.io link from another. Name the placement after the page and the spot on it, such as `tides-button`. The Markdown copies for agents drop the tags.

Avoid spreading large numeric arrays into `Math.min` or `Math.max`; the argument list can overflow. Scan the values in a loop instead.

## Updates

`/updates/` merges two content collections defined in `website/src/content.config.ts`:

- **Releases** come from GitHub Releases at build time. `SOURCES` in `website/src/utils/changelog.ts` lists the repositories, their category, and any tag prefix. Prereleases are left out.
- **Announcements** are Markdown files in `website/src/content/announcements/`, with `title`, `date`, `summary`, optional `projects` (empty means all of Open Waters), and optional `image`. A file with `draft: true`, or a `date` still in the future, shows in `npm run dev` and is left out of builds. A future-dated announcement appears with the first rebuild after its date, so up to six hours late.

`npm run build` fetches every repository's releases twice, once for `astro check` and once for `astro build`, and GitHub allows 60 anonymous requests an hour per IP. Set `GITHUB_TOKEN` in your shell, not a `.env` file, when you build more than once an hour. Use a fine-grained token with no permissions, and replace it before it expires, since an expired token fails every build with "GITHUB_TOKEN is invalid or expired": it only reads public releases, and Workers Builds, where it is a build secret, exposes it to every branch's build.

## Markdown and crawlers

Cloudflare's managed Markdown for Agents feature is unavailable on this zone's plan. `website/src/worker.ts` negotiates `Accept: text/markdown`, using `website/src/utils/negotiate.ts` and the Markdown files generated by the `markdownPages` hook in `website/astro.config.mjs`.

`website/src/pages/ais/privacy.astro` fetches the Open Waters AIS privacy policy from the aiscast repository at build time. Set `AIS_PRIVACY_POLICY_URL` to build against a local copy served over HTTP.

Before adding an Astro integration, check its Astro 7 peer dependency and license. The served crawler policy is `website/public/robots.txt`. A 403 from an agent sandbox can be Cloudflare reacting to the sandbox request fingerprint; verify crawler access in Cloudflare's AI Crawl Control dashboard.

## Deployment

Cloudflare Workers Builds creates preview versions for pull requests and deploys `main` for all three workers, each when its own directory changes. Each has its own Wrangler configuration:

- `website/wrangler.jsonc` deploys `openwaters-io` for `openwaters.io` and `www.openwaters.io`.
- `api/wrangler.jsonc` deploys `openwaters-api` without a public route. The gateway reaches it through a service binding.
- `gateway/wrangler.jsonc` deploys `openwaters-api-gateway`, which owns `api.openwaters.io`.

The private `openwaters-og` renderer lives in `website/og-worker`. Run `npm run og:deploy -w website` to deploy it before releasing either caller. It has no public route. The website keeps serving `/share-card` and AIS keeps serving its existing `.png` routes. Each calls the renderer through its `OG` service binding and applies its own cache policy.

A binding call posts JSON to `https://og.internal/render`. A site card supplies `title`, optional `description`, and an optional `background` of `bathymetry` or `ais`. AIS sends `layout: "ais"` with its stats, optional photo data URL, and credit. Slackwater can send `site: "slackwater"` and its `renderChartArtwork` result as `artwork`. PNG artwork preserves the React chart's text and fonts. The renderer also accepts inline SVG artwork and JPEG data URLs. Inputs are capped at 3 MB, with inline SVG capped at 250 KB.

Run `npm run og:build -w website` and `npm run og:preview -w website -- --port 8797` to test the built worker. In another terminal run `TEST_OG_URL=http://localhost:8797 node --test website/og-worker/worker.test.ts`.

A release in another repository doesn't push here, so `.github/workflows/updates-rebuild.yml` rebuilds production every six hours through a Workers Builds deploy hook, whose URL is the `CLOUDFLARE_DEPLOY_HOOK_URL` secret in the `deploy` environment. Run the workflow by hand to publish a release sooner.

This repository has no versioned release process. A merge to `main` is the production release.
