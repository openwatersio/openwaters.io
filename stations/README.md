# Station pages

The tide and current station pages for openwaters.io, built with TanStack Start and deployed as the `openwaters-stations` Cloudflare Worker. It serves these routes on `openwaters.io`:

- `/sitemap-index.xml` for the website and published station sitemaps. AIS has a separate index.
- `/tides/<lang>/*` for tide stations.
- `/currents/<lang>/*` for current stations.
- `/tides/_app/*` for this build's own scripts, styles, preview images, and station index.

Every other path on `openwaters.io` stays with the website Worker. The pages are open to search engines, and `robots.txt` on the website Worker lists both indexes. `INDEXABLE` in `src/lib/site.ts` is `true`; setting it to `false` sends `X-Robots-Tag: noindex` on every response and adds the `noindex` meta tag.

IndexNow tells Bing and the other participating engines about the pages. Its key file is `website/public/<key>.txt`, served by the website Worker. Production deploys run `npm run deploy:cloudflare`, which submits the station URLs a deploy adds or removes:

1. `node tools/indexnow.mjs changed .output/indexnow.txt` compares the `<loc>` sets of the live sitemaps with the ones the build wrote, and writes the URLs in only one of them.
2. `wrangler deploy` deploys the build.
3. `node tools/indexnow.mjs submit .output/indexnow.txt` posts those URLs, and nothing when there are none.

Only `wrangler deploy` decides whether the deploy fails, so check the build log of a deploy that adds or removes stations, such as a database bump. The next deploy compares against sitemaps that already have that deploy's changes, so URLs a failed step missed are never listed again:

- **Failed comparison:** the log shows why, and nothing is submitted. To recover the list, check out and build the commit that was live before the deploy, then run `changed` there. It compares that older build with the live sitemaps, which gives the same URLs. Or run `all` to resend every URL; `all` can't resend removed URLs.
- **Failed submission:** the log lists the URLs IndexNow didn't take. Save them to a file and run `submit` on it.

`changed` and `submit` import `src/lib/*.ts`, so `deploy:cloudflare` runs them with `--experimental-strip-types` for Node versions before 22.18, which may be what Workers Builds runs. Run `submit` with `--dry-run` to print the URLs without posting. Station pages change every night but are only added or removed when the database changes, so most deploys submit nothing. While `INDEXABLE` is `false`, `changed` lists nothing, so after setting it back to `true`, run `all` once.

`node tools/indexnow.mjs all` submits every URL in the live sitemaps, as a one-time backfill (`--dry-run` prints the count without posting). Don't repeat it daily; IndexNow answers that with a 429.

## Where paths come from

Station paths come from `@slackwater/database`, the same package slackwater.xyz reads. `db.stationRoutes(kind)` gives each station's slug and path, so a station has one address everywhere (see `src/lib/routes.ts`). The database paths look like `/tides/ca/bc/victoria/`. `localPath(lang, path)` in `src/lib/site.ts` turns one into its public path, `/tides/en/ca/bc/victoria/`, and `splitLocalPath` reverses it. English is available everywhere. German, French and Spanish appear where the station path matches the language coverage in `src/lib/site.ts`.

The station finder and pages share a compact administrative region index keyed by kind and station ID. After updating the database, run `node --experimental-strip-types tools/sync-regions.mjs` and review the changes to `src/lib/regions.json`. The script uses the same publication and licence checks as the station pages. It reads station identities from the site's pinned package. Every build compares the entire index with the resolver. If a published key disappears, verify and document its successor or withdrawal in the PR, then remove the obsolete key from the index before regenerating. Regional labels do not create routes or replace water names.

When a database release moves a station, publish any new credits on the website first. Once the PR checks pass, build the reviewed commit and run `npm run deploy:cloudflare` here before merging the matching website and API pins. Check the live old links, new pages and finder coordinates and time zone against the released record before changing the website’s station ID redirects. Immediately before merge, recheck the destinations and confirm in the openwaters-stations deployment history that the staged version is still current. Scheduled rebuilds can run late. Finish before the 09:15 UTC rebuild and avoid concurrent station deploys. If another build intervenes, repeat the station deploy and checks. Update slackwater.xyz last. The website and stations deploy independently on merge.

For rollback, revert incoming redirects on slackwater.xyz and the website first. Keep credits, corrected coordinates and published destinations available, including during the hour that slackwater.xyz redirects can remain cached. Use a forward fix for station data if a previous build would break published links or restore an incorrect position.

The station build writes `/sitemap-index.xml` from the same files it emits for `LANGS` plus the website's `/sitemap.xml`. The individual sitemaps carry reciprocal language links. The two finder defaults use the language-neutral URLs. Other defaults use English. After deployment verify the index and its children before replacing the individual submissions in Search Console and Bing. Leave the AIS index submitted separately.

The catalogue uses both `pr` and `us/pr` for Puerto Rico. Canadian coverage requires a `qc` or `nb` subdivision. The current catalogue has no current stations under these eligible paths. The language tests exercise the published list directly.

## Finding stations

The English tide and current indexes show a full-width map above the server-rendered browse links. Visiting either hub loads Leaflet and requests tiles from OpenStreetMap automatically. Search and the map retry failed loads and share one successful request for `/tides/_app/stations.json` per directory page. Search also uses the directory titles and shows both kinds when a place has both.

The map uses the published paths in the index. Selecting a dense group zooms in. Overlapping stations remain separate links even at the same coordinates. The build output test checks each station and directory destination against the generated files. When adding another language, use its published paths and limit results to the pages available in that language.

## Development

`stations/` is not a root npm workspace. It has its own `package-lock.json`, its own dependency set (TanStack Start, Nitro, Vite, and the `@slackwater` packages), and its own Node version in `mise.toml`, so install and run everything from this directory:

```sh
npm ci
npm run dev
npm run build
npm run typecheck
npm test
```

`npm run dev` serves on `http://localhost:5174`. Run `npm run typecheck` after `npm run build`: `src/routeTree.gen.ts` is gitignored and only exists as a build side effect. `npm run preview` runs the built Worker with Wrangler.

The Worker needs the Workers Paid plan, and it calls the `openwaters-og` renderer through its `OG` service binding. See `wrangler.jsonc`.

## Analytics

The pages follow the openwaters.io Plausible contract in [website/ANALYTICS.md](../website/ANALYTICS.md). `src/lib/analytics.ts` and `src/lib/analytics-proxy.ts` are ports of the website's modules of the same names, and `src/worker.ts` serves the tracker and the event route under `/tides/_app/`. The browser allows the current canonical page and browse paths. The Worker checks pageviews and engagement against the exact localized paths used for prerendering. Unknown paths and shared timestamps stay grouped by kind and language. Keep the ports in step with the website's.

## Parity check

`tools/parity.mjs` fetches every tide and current page listed in slackwater.xyz's `sitemap-tides.xml`, `sitemap-currents.xml` and `sitemap-static.xml` (station pages, and place and browse pages from the static one; `parityPaths` keeps only paths under `/tides/` and `/currents/`), fetches the same page at `localPath('en', path)` under a base URL, and compares them with `comparePages` in `src/lib/parity.ts`. It compares content only: the `h1` (a place listing matches on the name before the first comma of slackwater.xyz's heading), each table's turns as ordered `(time[dateTime], value)` pairs so the two schedule layouts compare equal, station facts, structured data types, and the "Not for navigation" warning. Header, footer, links, and asset URLs are not compared. It takes the base URL as an argument, so it can check a local preview, a pull request preview, or production:

```sh
node tools/parity.mjs https://pr-NNN-openwaters-stations.<account>.workers.dev
node tools/parity.mjs http://localhost:8787 --sample 200
```

`--sample N` checks `N` pages spread evenly across the sitemaps instead of all of them. The script prints each differing page with one line per difference and a summary, and exits `1` when any page differs or is not a 200, and `2` on bad arguments.

## Deployment

Cloudflare Workers Builds deploys the Worker on a merge to `main` that touches `stations/`, and builds a preview version for each pull request that touches it. `.github/workflows/stations-rebuild.yml` triggers a production build every night through a Workers Builds deploy hook, because each page's `lastmod` and the station data come from the build. The build fetches the full git history when the clone is shallow (`npm run build:cloudflare`), since the place pages' `lastmod` is the date of the last commit to touch their source. Settings are in [CONTRIBUTING.md](../CONTRIBUTING.md#deployment).
