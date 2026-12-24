import { usesReviewedRegions } from './region-scope'
import { administrativeName } from '#/lib/administrative'
import { isLang, languagesFor, type Lang } from './site'
import { messages } from './messages'
import { createServerFn } from '@tanstack/react-start'
import { kindLabel } from './copy'
import { index, memoByKind, moved, stationsOfKind, trees, locate } from './resolve'
import { bearing, distanceNm, nearby } from './nearby'
import { PASS_GUIDES, type PassGuide } from './passes'
import { kindRoot, parentPath, placeTree, type Place } from './places'
import type { Kind, Station } from './station'
import { stillwellGauge } from './stillwell'

/**
 * The only way a route may reach the catalogue.
 *
 * Route loaders are isomorphic — they also run on the client during
 * client-side navigation — so a plain function wrapping `loadCatalogue()`
 * still ends up imported into the client bundle even behind
 * `createServerOnlyFn`, which only guards the call at runtime, not the import
 * at build time. `createServerFn` is the boundary that actually code-splits:
 * the client gets an RPC stub, and this handler — with the whole tide
 * database behind it — never ships. Routes call this; nothing else imports
 * `catalogue.ts` directly except this file and the build-time sitemap and
 * prerender-list generators.
 */
/** One row of the browse index: enough to render a link, and nothing else. */
export interface StationRow {
  slug: string
  path: string
  name: string
  region?: string
  /** Live gauge expected when reporting. Only included on a browse row when true. */
  live?: true
}

const toRow = (s: Pick<Station, 'slug' | 'path' | 'name' | 'region'>): StationRow => ({
  slug: s.slug,
  path: s.path,
  name: s.name,
  ...(s.region ? { region: s.region } : {}),
})

/** A tide listing can use the catalogue's gauge metadata before the browser asks the provider. */
function marked(row: StationRow, station: Station): StationRow {
  if (station.kind !== 'tide' || (station.source === 'chs' && station.derived)) return row
  const chs = station.source === 'chs' ? station : station.chs
  const chsAvailable = chs?.chsCode && chs.chsLive?.available === true
  return stillwellGauge(station) || chsAvailable ? { ...row, live: true } : row
}

/**
 * The same row, headed by jurisdiction where the water does not name itself.
 *
 * A page that spans jurisdictions wants them as headings: Japan's stations
 * have no other structure, and a US state code still tells a reader something
 * on a country page. A page already titled for one jurisdiction does not —
 * see the subdivision branch below.
 */
const toAreaRow = (s: Station, lang: Lang): StationRow =>
  toRow({ ...s, region: s.region ?? administrativeName(s, lang) ?? (usesReviewedRegions(s.path) ? undefined : s.area) })

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** One child page of a browse index: a country, or a subdivision of one. */
export interface PlaceLink {
  href: string
  name: string
  count: number
  /** Only countries carry one; subdivisions are already under their country. */
  continent?: string
}

/** A link one level up, or one step of a breadcrumb. */
export interface Crumb {
  href: string
  label: string
}

/** What one page of the browse hierarchy renders. */
export interface PlaceIndex {
  /** The place this page is of, short — "Washington". Absent on the worldwide index, which is of no place. */
  name?: string
  /** The same place with its country — "Washington, United States". It feeds the `<title>`, the description and the CollectionPage name; the heading shows `name`. */
  title?: string
  /** Every page above this one, from the kind's index down. Empty on the index itself. */
  crumbs: Crumb[]
  /** Who published the predictions under this page, most stations first. */
  sources: string[]
  /** The same place's page for the other kind, where it has one; the other kind's index, on this kind's. */
  other?: { href: string; count: number }
  /** Pages below this one. Empty on a page that holds stations and nothing else. */
  places: PlaceLink[]
  /** The stations that live on this page rather than on a child of it. */
  rows: StationRow[]
  /** Every station under this page, child pages included. */
  count: number
}

function byEdition<T>(build: (kind: Kind, lang: Lang) => T) {
  const cache = new Map<Lang, (kind: Kind) => T>()
  return (kind: Kind, lang: Lang = 'en') => {
    let get = cache.get(lang)
    if (!get) {
      get = memoByKind(kind => build(kind, lang))
      cache.set(lang, get)
    }
    return get(kind)
  }
}

const editionStations = byEdition((kind, lang) => lang === 'en' ? stationsOfKind(kind)
  : stationsOfKind(kind).filter(s => languagesFor(s.path).includes(lang)))
const editionTree = byEdition((kind, lang) => lang === 'en' ? trees(kind) : placeTree(editionStations(kind, lang), lang))

/** Each place page's stations and child places, grouped once rather than filtered per page. */
const children = byEdition((kind, lang) => {
  const out = new Map<string, { places: Place[]; stations: Station[] }>()
  const at = (path: string) => {
    let held = out.get(path)
    if (!held) out.set(path, (held = { places: [], stations: [] }))
    return held
  }
  for (const p of editionTree(kind, lang).values()) at(p.up).places.push(p)
  for (const s of editionStations(kind, lang)) at(parentPath(s.path)).stations.push(s)
  return out
})

/**
 * Who a station's predictions come from, in the words a place page uses.
 *
 * A tide row names its publisher. A NOAA current row does not, because the
 * NOAA bundle is the only place bundled currents come from — the same reason
 * the station page says "NOAA harmonic constituents" without reading a field.
 */
const NOAA = 'US National Oceanic and Atmospheric Administration'
const sourceOf = (s: Station) =>
  s.source === 'chs' ? 'Canadian Hydrographic Service' : s.kind === 'tide' ? s.publisher || undefined : NOAA

/** Each place page's publishers by station count, the kind's index included, tallied once. */
const sources = byEdition((kind, lang) => {
  const out = new Map<string, Map<string, number>>()
  for (const s of editionStations(kind, lang)) {
    const source = sourceOf(s)
    if (!source) continue
    for (let p = parentPath(s.path); p.length >= kindRoot(kind).length; p = parentPath(p)) {
      let tally = out.get(p)
      if (!tally) out.set(p, (tally = new Map()))
      tally.set(source, (tally.get(source) ?? 0) + 1)
    }
  }
  return out
})

const otherKind = (kind: Kind): Kind => (kind === 'tide' ? 'current' : 'tide')

/** The pages above `path`, from the kind's index down to its parent. */
function crumbs(kind: Kind, path: string, lang: Lang): Crumb[] {
  const tree = editionTree(kind, lang)
  const out: Crumb[] = []
  for (let p = parentPath(path); tree.has(p); p = parentPath(p)) out.unshift({ href: p, label: tree.get(p)!.name })
  return [{ href: kindRoot(kind), label: messages[lang][kindLabel(kind)] }, ...out]
}

/**
 * One page of the geographic browse hierarchy: `/tides/`, a country under it,
 * or a subdivision under that.
 *
 * The whole point of this function is what it does NOT return. A flat index
 * of every station serialised 4,792 rows into one page's loader data — 322 KB
 * of a 922 KB page, for a list nothing on the client ever reads back. Asking
 * for one place at a time keeps both the rendered list and that payload
 * proportional to the place, so neither grows when the corpus does. See #33.
 *
 * `undefined` for a path that is no place, so the route can 404 rather than
 * render an empty page for any URL that parses.
 */
function placeIndex(kind: Kind, path: string, lang: Lang): PlaceIndex | undefined {
  const root = path === kindRoot(kind)
  const place = editionTree(kind, lang).get(path)
  if (!root && !place) return undefined
  const below = children(kind, lang).get(path) ?? { places: [], stations: [] }
  const subdivision = place && place.up !== kindRoot(kind)
  const trail = place ? crumbs(kind, path, lang) : []
  const tally = sources(kind, lang).get(path) ?? new Map<string, number>()
  const there = kindRoot(otherKind(kind)) + path.slice(kindRoot(kind).length)
  const other = root ? undefined : editionTree(otherKind(kind), lang).get(there)
  const elsewhere = root
    ? { href: kindRoot(otherKind(kind)), count: editionStations(otherKind(kind), lang).length }
    : other && { href: other.path, count: other.count }
  return {
    ...(place ? { name: place.name, title: place.title } : {}),
    crumbs: trail,
    sources: [...tally].sort(([, a], [, b]) => b - a).map(([name]) => name),
    ...(elsewhere ? { other: elsewhere } : {}),
    places: below.places
      .map((p) => ({ href: p.path, name: p.name, count: p.count, ...(p.continent ? { continent: p.continent } : {}) }))
      .sort(byName),
    // Water headings only on a subdivision. The jurisdiction is the page's own
    // title, so repeating it says nothing — and the provider rows near a border
    // carry the neighbouring one, which on a page titled "BC, Canada" reads as a
    // contradiction rather than a heading. `area` is dropped there for that
    // reason; `region` is the water and stays.
    rows: below.stations.map((s) => marked(subdivision ? toRow(s) : toAreaRow(s, lang), s)).sort(byName),
    count: root ? editionStations(kind, lang).length : place!.count,
  }
}

/**
 * The nearest stations of the same kind, for the "Nearby" list on a station page.
 *
 * Server-side for the same reason as everything else here: answering it needs
 * the whole catalogue in memory, and the page needs only six names.
 *
 * One scan of the station's own kind per request, against the memoised
 * `stationsOfKind` list, NOT an all-pairs map built on first use. The map put
 * the whole cost on the first station page each Worker isolate served, and
 * when the corpus grew that request ran out of CPU and Cloudflare answered
 * it with error 1102. Nor a per-request copy of the catalogue: spreading it
 * into a fresh array and ranking it for every page is what once broke the
 * prerender.
 */
const neighbours = (station: Station, lang: Lang) => nearby(station, editionStations(station.kind, lang))

/**
 * A neighbour carries its position and its leg from the page's station.
 *
 * Only the nearby list is widened, NOT `StationRow`: a browse page serialises
 * every row it lists into its loader data, and four more numbers each is the
 * payload growing by more than half for fields that page never renders.
 */
export interface NearbyRow extends StationRow {
  latitude: number
  longitude: number
  /** Great-circle distance from the page's station, nautical miles. */
  nm: number
  /** Initial course FROM the page's station TO this one, degrees true. */
  bearing: number
}

function nearbyRows(station: Station, lang: Lang): NearbyRow[] {
  return neighbours(station, lang).map((s) => ({
    ...toRow(s),
    latitude: s.latitude,
    longitude: s.longitude,
    nm: distanceNm(station, s),
    bearing: bearing(station, s),
  }))
}

/** What a path under `/tides/` or `/currents/` is. */
export type Resolved =
  | { page: 'station'; station: Station; nearby: NearbyRow[]; crumbs: Crumb[]; guide?: PassGuide }
  | { page: 'place'; path: string; index: PlaceIndex }
  | { page: 'redirect'; path: string }

/**
 * One lookup for every page under a kind's index.
 *
 * A place and a station can share a path's shape — `/tides/us/pa/` is a
 * subdivision, `/tides/jp/kushiro/` a station in a country the database gives
 * no subdivisions — so only the catalogue can say which a path is.
 *
 * A bare `/tides/<slug>/` is the address Slackwater's share sheet mints, and it
 * answers with the station's path so the route can send the reader there. A
 * slug is never two letters, so it cannot be read as a country.
 */
export const resolvePath = createServerFn({ method: 'GET' })
  .validator((data: { kind: Kind; path: string; lang?: Lang }) => data)
  .handler(({ data: { kind, path, lang = 'en' } }): Resolved | undefined => {
    if (!isLang(lang)) return undefined
    const hit = locate(kind, path)
    if (hit?.page === 'station') {
      const station = hit.station
      const guide = PASS_GUIDES.get(station.legacyId ?? station.id)
      return { page: 'station', station, nearby: nearbyRows(station, lang), crumbs: crumbs(kind, path, lang), ...(guide ? { guide } : {}) }
    }
    if (hit?.page === 'place') {
      const place = placeIndex(kind, path, lang)
      return place ? { page: 'place', path, index: place } : undefined
    }
    return hit
  })

/** One kind's share of the `/stations/` hub: its total and its biggest places. */
export interface HubKind {
  href: string
  count: number
  top: PlaceLink[]
}

/**
 * The `/stations/` hub: each kind's count and the countries with the most
 * stations, so the page links somewhere a searcher wants to go rather than
 * only to the two indexes. Counts come from the catalogue so they never go
 * stale against it.
 */
export const stationsHub = createServerFn({ method: 'GET' }).handler(() => {
  const hub = (kind: Kind): HubKind => ({
    href: kindRoot(kind),
    count: stationsOfKind(kind).length,
    top: [...(children(kind).get(kindRoot(kind))?.places ?? [])]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 12)
      .map((p) => ({ href: p.path, name: p.name, count: p.count })),
  })
  return { tide: hub('tide'), current: hub('current') }
})

export const stationBySlug = createServerFn({ method: 'GET' })
  .validator((data: { kind: Kind; slug: string }) => data)
  .handler(({ data }) => {
    const station = index().bySlug.get(`${data.kind}/${data.slug}`)
    if (station) return station
    const destination = moved().get(`${kindRoot(data.kind)}${data.slug}/`)
    return destination ? index().byPath.get(destination) : undefined
  })
