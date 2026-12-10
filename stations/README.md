# Station pages

The tide and current station pages for openwaters.io, built with TanStack Start and deployed as the `openwaters-stations` Cloudflare Worker. It serves three prefixes on `openwaters.io`:

- `/tides/en/*` for tide stations.
- `/currents/en/*` for current stations.
- `/tides/_app/*` for this build's own scripts, styles, preview images, and station index.

Every other path on `openwaters.io` stays with the website Worker. Every response carries `X-Robots-Tag: noindex` until launch. `INDEXABLE` in `src/lib/site.ts` is `false`, and it also drives the `noindex` meta tag.

## Where paths come from

Station paths come from `@slackwater/database`, the same package slackwater.xyz reads. `db.stationRoutes(kind)` gives each station's slug and path, so a station has one address everywhere (see `src/lib/routes.ts`). The database paths look like `/tides/ca/bc/victoria/`. `localPath(lang, path)` in `src/lib/site.ts` turns one into its public path, `/tides/en/ca/bc/victoria/`, and `splitLocalPath` reverses it. English is the only published language.

## Development

`stations/` is not a root npm workspace. It has its own `package-lock.json`, its own dependency set (TanStack Start, Nitro, Vite, and the `@slackwater` packages), and its own Node version in `mise.toml`, so install and run everything from this directory:

```sh
npm ci
npm run dev
npm run build
npm run typecheck
npm test
```

`npm run dev` serves on `http://localhost:5174`. Run `npm run typecheck` after `npm run build`: `src/routeTree.gen.ts` is gitignored and only exists as a build side effect. `npm run preview` runs the built Worker with Wrangler, and `npm run deploy` builds and deploys it.

The Worker needs the Workers Paid plan, and it calls the `openwaters-og` renderer through its `OG` service binding. See `wrangler.jsonc`.

## Parity check

`tools/parity.mjs` fetches every page in slackwater.xyz's `sitemap-tides.xml` and `sitemap-currents.xml`, fetches the same page at `localPath('en', path)` under a base URL, and compares them with `comparePages` in `src/lib/parity.ts`. It compares content only: the `h1`, tables, station facts, structured data types, and the "Not for navigation" warning. Header, footer, links, and asset URLs are not compared. It takes the base URL as an argument, so it can check a local preview, a pull request preview, or production:

```sh
node tools/parity.mjs https://pr-NNN-openwaters-stations.<account>.workers.dev
node tools/parity.mjs http://localhost:8787 --sample 200
```

`--sample N` checks `N` pages spread evenly across the sitemaps instead of all of them. The script prints each differing page with one line per difference and a summary, and exits `1` when any page differs or is not a 200, and `2` on bad arguments.

## Deployment

`.github/workflows/stations-deploy.yml` publishes the Worker on a merge to `main` that touches `stations/` and every night, because each page's `lastmod` and the station data come from the build. `.github/workflows/stations-preview.yml` uploads a preview version for pull requests that touch `stations/` and comments its URL. Both build with no secret, then publish from a second job using the Wrangler pinned in `tools/deploy`, after `tools/deploy/check-config.mjs` confirms the built Worker config is the reviewed one.
