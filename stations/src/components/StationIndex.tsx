import { createIndexLoader } from '#/lib/finder'
import { useState, type ReactNode } from 'react'
import { words } from '#/lib/words'
import { messages } from '#/lib/messages'
import { kindLabel, stationsLabel } from '#/lib/copy'
import type { Crumb, PlaceLink, StationRow } from '#/lib/catalogue-server'
import { UNPLACED } from '#/lib/places'
import { DEFAULT_LANG, languagesFor, localPath, type Lang } from '#/lib/site'
import type { Kind } from '#/lib/station'
import { Breadcrumb } from './Breadcrumb'
import { LanguageMenu } from './LanguageMenu'
import { CurrentShortcuts } from './CurrentShortcuts'
import { StationFinder } from './StationFinder'
import { SearchBar } from './SearchBar'
import { SlackwaterCta } from './SlackwaterCta'

/**
 * Five regions in the tide database are bare numbers - "02", "08", "10" - NOAA
 * codes for Great Lakes and border waters, covering a few dozen stations. As a heading a
 * reader can read, "02" is worse than nothing, and they sort ahead of every real
 * place, so the page opened on them. Treated as unplaced.
 */
const isPlace = (region: string) => !/^\d+$/.test(region)

/**
 * Group only when region data covers a meaningful share of the rows.
 *
 * `rows.some((r) => r.region && isPlace(r.region))` was the original rule:
 * group if ANY row has a placeable region. That held while no current
 * station had one at all. Then `boundary-pass` gained a curated region and
 * the CHS gates carry one each — and `.some()`
 * fired on that alone, sorting one-station headings ahead of an
 * `Elsewhere` bucket holding the hundreds of others. A reader looking for a US
 * current station scrolled past two dozen Canadian headings to reach the
 * site's entire bulk under a heading that isn't a place.
 *
 * Half is the line, and it is the same guarantee said as a threshold: group
 * and `Elsewhere` can never hold more of the page than the real headings do.
 * Below it a page stays one flat list — the current index at 2.8% placed,
 * Alaska at 49%, where about half its stations would otherwise pile up under a
 * heading that isn't a place. Above it the water names enough of the page to
 * be worth reading — Japan at 99%, Florida at 63%.
 */
const PLACED_SHARE_TO_GROUP = 0.5

function group(rows: StationRow[]): [string, StationRow[]][] {
  const by = new Map<string, StationRow[]>()
  for (const r of rows) {
    const key = r.region && isPlace(r.region) ? r.region : UNPLACED
    const list = by.get(key)
    list ? list.push(r) : by.set(key, [r])
  }
  // `Elsewhere` last, everything else alphabetical: it is a fallback bucket, not
  // a place, so it should not sort into the middle of real regions.
  return [...by.entries()].sort(([a], [b]) =>
    a === UNPLACED ? 1 : b === UNPLACED ? -1 : a.localeCompare(b),
  )
}

/**
 * One page of a browse index: the places below it, then the stations on it.
 *
 * Four pages share this shape rather than four components — the worldwide
 * index (all places, no stations), a country that fits on one page (no
 * places, all its stations), a country too big to (its subdivisions, plus the
 * few stations no subdivision claims), and a subdivision (its stations). A
 * page can hold both lists, which is what keeps the handful of US stations
 * with no state code reachable from somewhere other than the sitemap.
 *
 * Within a page, stations still group under `region` — the water rather than
 * the jurisdiction. Those regions are a long tail (about half name a single
 * station), which is why region labels a list here and is never a route; see
 * `placeTree` in `places.ts`.
 *
 * Most current stations carry no region at all (the NOAA bundle has no such
 * field) — a curated few (CHS gates, `boundary-pass`) do, but not enough of
 * the corpus to earn grouping, so they render as one alphabetical list. The
 * shape follows the data instead of forcing both kinds into the same
 * furniture. See `PLACED_SHARE_TO_GROUP` for the threshold.
 */
export function StationIndex({
  kind,
  lang = DEFAULT_LANG,
  rows,
  places = [],
  name,
  path,
  crumbs = [],
  subtitle,
  sources = [],
}: {
  kind: Kind
  /** The language folder the page is served in. */
  lang?: Lang
  rows: StationRow[]
  places?: PlaceLink[]
  /** The place's database path, for the language menu. Absent on a kind's index. */
  path?: string
  /** The place's own name, for the heading and the last crumb. Absent on a kind's index. */
  name?: string
  /** Every page above this one, from the kind's index down. */
  crumbs?: Crumb[]
  /** The line under the heading. */
  subtitle?: ReactNode
  /** Who published the predictions, shown after the call to action. */
  sources?: string[]
}) {
  const [loadIndex] = useState(createIndexLoader)
  const placed = rows.filter((r) => r.region && isPlace(r.region)).length
  const grouped = rows.length > 0 && placed / rows.length >= PLACED_SHARE_TO_GROUP
  const directoryPath = path ?? (kind === 'tide' ? '/tides/' : '/currents/')
  const label = name ?? messages[lang][stationsLabel(kind)]
  const isKindRoot = !name && (path === undefined || path === kindRootPath(kind))
  return (
    <main className="pb-24 pt-4">
      <div className="mx-auto max-w-5xl px-5 sm:px-6">
        <Breadcrumb lang={lang} trail={crumbs.length ? crumbs : [{ href: kind === 'tide' ? '/tides/' : '/currents/', label: messages[lang][kindLabel(kind)] }]}>
          <SearchBar loadIndex={loadIndex} lang={lang} initial={name ?? ''} />
          <LanguageMenu lang={lang} path={directoryPath} available={languagesFor(directoryPath)} />
        </Breadcrumb>
        <h1 className={isKindRoot && lang === 'en' ? 'mt-4 text-2xl font-semibold tracking-tight text-sw-paper sm:text-3xl' : 'mt-8 text-4xl font-semibold tracking-tight text-sw-paper sm:text-5xl'}>{label}</h1>
      </div>
      {isKindRoot && lang === 'en' && <StationFinder kind={kind} lang={lang} loadIndex={loadIndex} />}
      <div className="mx-auto max-w-5xl px-5 sm:px-6">
        {subtitle && <div className="mt-3 max-w-3xl text-sw-steel">{subtitle}</div>}
        {kind === 'current' && path && lang === 'en' && <CurrentShortcuts path={path} rows={rows} />}
        {places.length > 0 && <Places places={places} lang={lang} />}
        {rows.some((r) => r.live) && (
          <p data-live-key className="mt-10 -mb-6 text-sm text-sw-steel">
            <span aria-hidden="true" className="sw-live" /> {words(lang, 'gauge')}
          </p>
        )}
        {/* Water labels a list rather than heading a section: Washington's
            page names dozens of waters, and dozens of headings say nothing
            about the page's structure. */}
        {grouped ? (
          <ul className="mt-10 space-y-10">
            {group(rows).map(([region, list]) => (
              <li key={region}>
                <p className="text-sm font-medium uppercase tracking-wider text-sw-leaf">{region === UNPLACED ? words(lang, 'elsewhere') : region}</p>
                <List rows={list} lang={lang} />
              </li>
            ))}
          </ul>
        ) : rows.length > 0 ? (
          <div className="mt-10">
            <List rows={rows} lang={lang} />
          </div>
        ) : null}
        <SlackwaterCta lang={lang} placement="directory-cta" />
        {isKindRoot && <ForDevelopers lang={lang} kind={kind} />}
        {sources.length > 0 && <p className="mt-6 text-sm text-sw-steel">{`${words(lang, 'sources')}: ${sources.join(', ')}.`}</p>}
      </div>
    </main>
  )
}

const kindRootPath = (kind: Kind) => (kind === 'tide' ? '/tides/' : '/currents/')

/**
 * Where a developer goes from the finder to the data behind it. These are
 * openwaters.io's own pages, outside the language folder, so they are not
 * passed through `localPath`.
 */
export const DEVELOPER_LINKS: Record<Kind, { href: string; label: string }[]> = {
  tide: [
    { href: '/api/tides/', label: 'Tides API' },
    { href: '/tides/slackwater/', label: 'Slackwater prediction engine' },
    { href: '/tides/database/', label: 'Tide station database' },
    { href: '/tides/harmonics/', label: 'How tides are predicted' },
  ],
  current: [{ href: '/api/currents/', label: 'Currents API' }],
}

function ForDevelopers({ kind, lang }: { kind: Kind; lang: Lang }) {
  return (
    <section className="mt-10 print:hidden">
      <h2 className="text-sm font-medium uppercase tracking-wider text-sw-leaf">{words(lang, 'developers')}</h2>
      <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
        {DEVELOPER_LINKS[kind].map((l, i) => (
          <li key={l.href}>
            <a href={l.href} className="text-sw-paper/90 hover:text-sw-leaf">
              {lang === 'en' ? l.label : kind === 'current' ? words(lang, 'currentApi') : words(lang, (['api', 'engine', 'database', 'how'] as const)[i])}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The places below this page, under their continent where they have one.
 *
 * Continent is only ever set on a country, so a subdivision list renders as
 * one block — which is right, since every subdivision on a page shares its
 * country's continent and a heading repeating it would say nothing.
 */
function Places({ places, lang }: { places: PlaceLink[]; lang: Lang }) {
  const byContinent = new Map<string, PlaceLink[]>()
  for (const p of places) {
    const key = p.continent ?? ''
    const list = byContinent.get(key)
    list ? list.push(p) : byContinent.set(key, [p])
  }
  return (
    <>
      {[...byContinent.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([continent, list]) => (
          <section key={continent} className="mt-10">
            {continent && (
              <h2 className="text-sm font-medium uppercase tracking-wider text-sw-leaf">
                {lang === 'en' ? continent : continentName(continent, lang)}
              </h2>
            )}
            <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((p) => (
                <li key={p.href}>
                  <a href={localPath(lang, p.href)} className="text-sw-paper/90 hover:text-sw-leaf">
                    {p.name}
                  </a>{' '}
                  <span className="text-sw-steel">{p.count.toLocaleString(lang)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  )
}

function List({ rows, lang }: { rows: StationRow[]; lang: Lang }) {
  return (
    <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((r) => (
        <li key={r.slug}>
          <a href={localPath(lang, r.path)} className="text-sw-paper/90 hover:text-sw-leaf">
            {r.name}
            {/* Inside the link, so it is part of the link's name. One short element a row: a state's page
                lists hundreds, against a size budget. */}
            {r.live && <span data-live role="img" aria-label={lang === 'en' ? ', live readings' : ', ' + words(lang, 'live')} className="sw-live" />}
          </a>
        </li>
      ))}
    </ul>
  )
}

function continentName(name: string, lang: Lang) {
  const codes: Record<string, string> = {
    Europe: '150', 'North America': '003', 'South America': '005', Oceania: '009',
    Africa: '002', Asia: '142', 'Central America': '013', Caribbean: '029',
  }
  return codes[name] ? new Intl.DisplayNames([lang], { type: 'region' }).of(codes[name]) : name
}
