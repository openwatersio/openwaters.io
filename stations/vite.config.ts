import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'
import { loadCatalogue, stationAttribution } from './src/lib/catalogue'
import { prerenderPath } from './src/lib/prerender'
import { kindRoot, placeTree } from './src/lib/places'
import { APP_BASE, LANGS, languagesFor, localPath } from './src/lib/site'
import { buildSitemaps, sitemapIndex } from './src/lib/sitemap'
import { placeSources, validateShortcuts } from './src/lib/current-shortcuts'
import { buildRedirects } from './src/lib/redirects'
import { buildHeaders } from './src/lib/robots'
import { validateStationIndex } from './src/lib/finder'
import { buildStationIndex } from './src/lib/station-index'
import type { Kind } from './src/lib/station'

const BUILD_NOW = new Date().toISOString()
const catalogue = loadCatalogue()

const stationPaths = catalogue.map((s) => s.path)
// Each kind's index and every country and subdivision under it. Parameterised
// like the station pages, so listed for the same reason — and derived from the
// same catalogue the routes read, so the list cannot disagree with what the
// pages link to.
const PLACE_PATHS = (['tide', 'current'] as Kind[]).flatMap((kind) => [
  kindRoot(kind),
  ...placeTree(catalogue.filter((s) => s.kind === kind)).keys(),
])
const localized = (paths: string[]) => paths.flatMap(path => languagesFor(path).map(lang => localPath(lang, path)))
const browsePaths = localized(PLACE_PATHS)
const publicPaths = [...localized(stationPaths), ...browsePaths]
// A sitemap <lastmod> is only worth anything to a crawler while it is honest.
// Station pages print the day's predictions, so they really do change with
// every nightly build. Place pages change when their source does, so they are
// dated by the last commit to touch that source. The deploy checkout fetches
// full history for this; a shallow clone would date every page to HEAD.
const BUILD_DATE = BUILD_NOW.slice(0, 10)
const STATION_PATHS = new Set(stationPaths)
validateShortcuts(STATION_PATHS)
const commitDate = (files: string[]) =>
  execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { encoding: 'utf8' }).trim() || BUILD_DATE
const lastmod = (path: string, lang: string) => {
  if (STATION_PATHS.has(path)) return BUILD_DATE
  return commitDate(placeSources(path, lang))
}

// Written straight into public/ so Vite's static copy ships them under
// .output/public: the sitemaps beside their pages, the station index under the
// app prefix, and `_headers` for the static files the Worker never sees. All
// are gitignored: station pages carry the build date, so every build rewrites
// them. _redirects is generated the same way. IndexNow is not part of this
// build; the deploy compares these sitemaps with the live ones (tools/indexnow.mjs).
const writePublic = (name: string, contents: string) => {
  mkdirSync(dirname(`./public/${name}`), { recursive: true })
  writeFileSync(`./public/${name}`, contents)
}
const maps = LANGS.flatMap(lang => Object.entries(buildSitemaps(lang, catalogue, PLACE_PATHS, lastmod)))
for (const [name, xml] of maps) writePublic(name, xml)
writePublic('sitemap-index.xml', sitemapIndex(maps.map(([name]) => name)))
// The same station pages with their IDs, positions and whether Slackwater
// predicts them, so another site (Open Waters AIS's vessel pages) can link a
// place to the stations near it and draw the nearest tide.
const stationIndex = buildStationIndex(catalogue, stationAttribution)
validateStationIndex(JSON.parse(stationIndex))
writePublic(`${APP_BASE.slice(1)}stations.json`, stationIndex)
writePublic('_headers', buildHeaders())
writePublic('_redirects', buildRedirects(LANGS, stationPaths, PLACE_PATHS))

// The prerender crawl runs against `wrangler dev`, and wrangler dev watches its
// assets directory — which is .output/public, the directory the crawl is writing
// thousands of pages into. Every batch of writes restarted the server mid-crawl
// (over a hundred restarts a build), and a request in flight across a restart either lost its
// socket, taking the whole build down on an unhandled ECONNRESET, or came back
// empty and got written out as an empty page that every check then passed.
// Pointing the crawl's server at a directory nothing writes to leaves the
// watcher nothing to see. The crawl wants SSR for every route anyway: with
// .output/public mounted, a rebuild served the previous build's HTML straight
// back to the crawler instead of re-rendering it. Deploys are unaffected —
// .output/server/wrangler.json still mounts the real assets. See issue #48.
const PRERENDER_ASSETS = './.wrangler/prerender-assets'
mkdirSync(PRERENDER_ASSETS, { recursive: true })

// Deploy target is a Cloudflare Worker; the preset comes from NITRO_PRESET in the
// build script rather than inline config, so it stays put across nitro betas.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  // The React package imports CSS, which native Node cannot load during SSR.
  ssr: { noExternal: ['@slackwater/react'] },
  // On openwaters.io this Worker owns only /tides/en/*, /currents/en/* and
  // /tides/_app/*, so scripts, styles and fonts are emitted under
  // /tides/_app/assets/. Vite's `assetsDir`, not its `base`: Start derives the
  // router's basepath from `base`, which would move the pages too. Set for
  // every environment, not just the client: the server build resolves the
  // stylesheets' `?url` imports, and with its own default it printed
  // /assets/ links. Nitro reads the client's assetsDir for its immutable
  // cache-control rule. Icons sit under public/tides/_app/ for the same reason.
  build: { assetsDir: `${APP_BASE.slice(1)}assets` },
  // One clock for the whole build, so the server and client bundles agree on it
  // and every prerendered page is dated the day it was built. Freshness comes
  // from the nightly rebuild in .github/workflows/deploy.yml.
  // The database's version is read here rather than imported by the page code:
  // the bundler ships the package's package.json in the same chunk as its
  // decoder, so importing it decoded every station at Worker startup (#242).
  define: {
    __BUILD_NOW__: JSON.stringify(BUILD_NOW),
    // The pages whose paths are reported to analytics as they are; see src/lib/analytics.ts.
    __ANALYTICS_PAGES__: JSON.stringify(browsePaths),
    __PUBLIC_PAGE_PATHS__: JSON.stringify(publicPaths),
    __DATABASE_VERSION__: JSON.stringify(createRequire(import.meta.url)('@slackwater/database/package.json').version),
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      // `pages` is a top-level option, a sibling of `prerender` — not nested
      // inside it. The installed plugin's schema (tanstackStartOptionsObjectSchema
      // in @tanstack/start-plugin-core) validates `prerender` against a schema
      // with no `pages` field, so nesting it there is silently dropped and the
      // build still reports success while emitting zero station pages.
      // Public paths, language folder included: the routes serve nothing else.
      pages: publicPaths.map(path => ({ path })),
      // A page's server calls go under /tides/_app/ too. At Start's default, /_serverFn/, they
      // reached the website Worker, which refused them with a 406, and a page whose URL followed
      // the strip to a moment showed an error.
      serverFns: { base: `${APP_BASE}_serverFn` },
      prerender: {
        enabled: true,
        autoSubfolderIndex: true,
        // Parameterised routes are excluded from discovery, so without `pages`
        // above the build emits zero station pages and still reports success.
        // The browse index reaches every station through its country and
        // subdivision pages and would now let crawlLinks find them, but `pages`
        // stays: discovery through one chain of pages is a single point of
        // failure for the whole corpus.
        autoStaticPathsDiscovery: true,
        filter: ({ path }) => prerenderPath(path),
        crawlLinks: true,
        concurrency: 14,
      },
    }),
    // Plausible is served first-party by src/worker.ts (src/lib/analytics-proxy.ts), under the app prefix.
    nitro({
      entry: fileURLToPath(new URL('./src/worker.ts', import.meta.url)),
      alias: {
        // Wrap the preset so negotiation runs before Nitro's own static-asset shortcut.
        '#cloudflare-handler': fileURLToPath(new URL('./dist/presets/cloudflare/runtime/cloudflare-module.mjs', import.meta.resolve('nitro/package.json'))),
      },
      // Wrangler's own launcher, not `npx wrangler`: Nitro stops this server with
      // a SIGTERM to the process it spawned. Under npm 10 on Linux, which Workers
      // Builds runs, npx exits without passing the signal on, so wrangler and
      // workerd outlive the build and Workers Builds waits on them until it
      // times out. The launcher forwards the signal.
      commands: { preview: `node node_modules/wrangler/bin/wrangler.js --cwd ./ dev --assets ${PRERENDER_ASSETS}` },
    }),
    viteReact(),
  ],
})
