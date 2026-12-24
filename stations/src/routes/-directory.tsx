import { administrativeName } from '#/lib/administrative'
import { words } from '#/lib/words'
import { messages } from '#/lib/messages'
// Not a route: the leading `-` keeps the router's file scan off it. The two
// kinds' splat routes (`tides.$lang.$.tsx`, `currents.$lang.$.tsx`) share
// everything here.
import { notFound, redirect } from '@tanstack/react-router'
import { StationIndex } from '#/components/StationIndex'
import { StationPage } from '#/components/StationPage'
import { resolvePath, type PlaceIndex, type Resolved } from '#/lib/catalogue-server'
import { DESCRIPTION_LIMIT, TITLE_LIMIT, ogImageAlt, pageDescription, pageTitle, requiresBeta, WEB_ONLY_TIDE_SLUGS } from '#/lib/copy'
import { faqJsonLd, stationJsonLd } from '#/lib/json-ld'
import { APP_STORE_ID } from '#/lib/links'
import type { PassGuide } from '#/lib/passes'
import { placeHead } from '#/lib/place-head'
import { kindRoot } from '#/lib/places'
import { APP_BASE, isLang, languagesFor, localizeLinks, localPath, ORIGIN, pageUrl, SHARE_ORIGIN, type Lang } from '#/lib/site'
import type { Kind } from '#/lib/station'
import { useLiveNow } from '#/lib/use-live-now'
import stripCss from '#/components/station-strip.css?url'
import { parseInstant } from './instant-url'

type Page =
  | Exclude<Resolved, { page: 'redirect' }> & {
      /** The language folder the page was asked for in. */
      lang: Lang
      /** The moment a shared link fixed, and the segment it came from. */
      instant?: { at: Date; raw: string }
    }

/**
 * Every page under `/tides/<lang>/` or `/currents/<lang>/`: the index, a
 * country, a subdivision, a station, and a station at a shared moment.
 *
 * The catalogue knows only database paths (`/tides/ca/bc/victoria/`), so the
 * language is peeled off here and put back on every path that leaves: a
 * redirect, a link, a canonical URL. An unpublished or mis-cased language is a
 * 404, not a fallback to English.
 *
 * One route rather than one per shape, because the shapes collide:
 * `/tides/us/pa/` is a subdivision and `/tides/jp/kushiro/` a station, and
 * a station at an instant is one segment deeper than either. The last segment
 * is an instant when it parses as one; the rest is a path only the catalogue
 * can place.
 *
 * A malformed instant must 404, never fall back to "now": that would show the
 * receiver different water from the one that was actually shared. It does,
 * because an unparseable last segment stays in the path and matches nothing.
 */
export async function loadDirectory(kind: Kind, lang: string, splat: string | undefined): Promise<Page> {
  if (!isLang(lang)) throw notFound()
  const segments = (splat ?? '').split('/').filter(Boolean)
  const raw = segments.at(-1)
  const at = raw ? parseInstant(raw) : undefined
  if (at) segments.pop()
  const path = kindRoot(kind) + segments.map((s) => `${s}/`).join('')
  const hit = await resolvePath({ data: { kind, path, lang } })
  if (!hit) throw notFound()
  const target = hit.page === 'station' ? hit.station.path : hit.path
  if (!languagesFor(target).includes(lang)) throw notFound()
  // A catalogue rollback can remove the destination while the old URL still works.
  if (hit.page === 'redirect') {
    throw redirect({
      href: localPath(lang, hit.path) + (at ? raw : ''),
      statusCode: 301,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
  if (hit.page === 'place' && at) throw notFound()
  const localized = hit.page === 'station' && hit.guide ? { ...hit, guide: localizeGuide(lang, hit.guide) } : hit
  return at ? { ...localized, lang, instant: { at, raw: raw! } } : { ...localized, lang }
}

/** A guide is prose written against database paths; its links to other stations move into `lang`. */
function localizeGuide(lang: Lang, guide: PassGuide): PassGuide {
  const html = (h: string) => localizeLinks(lang, h)
  return { ...guide, html: html(guide.html), sources: html(guide.sources), faq: guide.faq.map((q) => ({ ...q, html: html(q.html) })) }
}

export function directoryHead(kind: Kind, page: Page | undefined) {
  if (!page) return {}
  if (page.page === 'place') return placeHead(kind, page.lang, page.index, page.path)
  const s = page.station
  const canonical = pageUrl(page.lang, s.path)
  const draft = page.lang === 'en' ? undefined : messages[page.lang]
  const region = administrativeName(s, page.lang)
  const suffix = region && !s.name.includes(region) ? ', ' + region : ''
  const baseTitle = draft ? `${s.kind === 'tide' ? draft.tideTitle : draft.currentTitle} – ${s.name}` : pageTitle(s)
  const title = draft && baseTitle.length + suffix.length <= TITLE_LIMIT
    ? baseTitle + suffix : baseTitle
  // A pass guide describes the water; without one a CHS page can promise only its identity.
  const summary = draft && (s.source === 'chs' ? draft.chsSummary : s.kind === 'tide' ? draft.tideSummary : draft.currentSummary)
  const description = draft
    ? (`${s.name}${suffix}. ${summary}`.length <= DESCRIPTION_LIMIT ? `${s.name}${suffix}. ${summary}` : `${s.name}. ${summary}`)
    : page.guide?.description ?? pageDescription(s)
  const card = `${ORIGIN}${APP_BASE}og/${kind === 'tide' ? 'tides' : 'currents'}/${s.slug}`
  // The flat share form, not the page's own path: shipped app builds parse
  // only `/<kind>/<slug>[/<instant>]` (`stationLink(from:)` in slackwater-ios).
  const opens = `${SHARE_ORIGIN}${kindRoot(kind)}${s.slug}/${page.instant?.raw ?? ''}`
  return {
    links: [
      // An instant URL points at the bare station URL, not itself: the instant
      // space is unbounded, so treating each shared moment as its own canonical
      // page would turn every link into an indexable near-duplicate.
      { rel: 'canonical', href: canonical },
      // The strip's styles, on station pages only: the place and index pages
      // under the same route draw no strip and never load them.
      { rel: 'stylesheet', href: stripCss },
    ],
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: page.instant ? canonical + page.instant.raw : canonical },
      { property: 'og:image', content: `${page.instant ? `${card}/${page.instant.raw}.png` : `${card}.png`}?v=${__DATABASE_VERSION__}${draft ? '&lang=' + page.lang : ''}` },
      // Replaces the root's alt, which describes the app screenshot, not this card.
      { property: 'og:image:alt', content: draft ? (s.source === 'chs' ? s.name : words(page.lang, 'chart') + ' · ' + s.name) : ogImageAlt(s) },
      // An empty override suppresses the inherited App Store banner on Beta-only pages.
      { name: 'apple-itunes-app', content: requiresBeta(s.legacyId ?? s.id) || (s.kind === 'tide' && WEB_ONLY_TIDE_SLUGS.includes(s.slug)) ? '' : `app-id=${APP_STORE_ID}, app-argument=${opens}` },
    ],
    // Structured data lives on the canonical page only: an instant page
    // canonicalises there, so a second copy would describe the same place twice.
    ...(page.instant
      ? {}
      : {
          scripts: [
            ...(draft ? [{ '@context': 'https://schema.org', '@type': 'WebPage', url: canonical, name: title, description, inLanguage: page.lang }] : []),
            ...stationJsonLd(s, page.lang, page.crumbs),
            ...(page.guide?.faq.length ? [faqJsonLd(page.guide.faq)] : []),
          ].map((json) => ({
            type: 'application/ld+json',
            children: JSON.stringify(json),
          })),
        }),
  }
}

export function Directory({ kind, page }: { kind: Kind; page: Page }) {
  const { now, live } = useLiveNow()
  if (page.page === 'place') {
    const { name, crumbs, sources, places, rows } = page.index
    return (
      <StationIndex
        kind={kind}
        lang={page.lang}
        name={name}
        path={page.path}
        crumbs={crumbs}
        places={places}
        rows={rows}
        sources={sources}
        subtitle={<Subtitle kind={kind} lang={page.lang} index={page.index} />}
      />
    )
  }
  const { station, nearby, crumbs, guide, instant, lang } = page
  // Keyed by station so its state can never outlive it. Station links are
  // plain anchors today, so every station is a fresh document; a client-side
  // `<Link>` would instead reuse this component across splat params, and
  // Victoria's CHS day, fetched curve and selected moment would draw under
  // the next port's name.
  const key = station.id
  if (!instant) return <StationPage key={key} lang={lang} station={station} now={now} live={live} nearby={nearby} crumbs={crumbs} guide={guide} />
  // The strip opens on the shared moment, and the reader's clock stays their
  // own, so Now still means now. A CHS page is `settled` from the first
  // render: the day it asks DFO for is the shared moment's, which came out of
  // the URL and nothing will replace — the opposite of a live page's
  // build-time placeholder.
  return station.source === 'bundled'
    ? <StationPage key={key} lang={lang} station={station} now={now} selectedAt={instant.at} live={live} nearby={nearby} crumbs={crumbs} />
    : <StationPage key={key} lang={lang} station={station} now={now} selectedAt={instant.at} live={live} settled nearby={nearby} crumbs={crumbs} guide={guide} />
}

/**
 * What a place page says under its heading, in one line: how many stations,
 * and the same place's page for the other kind where it has one.
 *
 * Read from the catalogue and nothing else, so each fact is a field rather
 * than a sentence someone has to keep true by hand. Who published the
 * predictions comes after the list, not here.
 */
function Subtitle({ kind, lang, index }: { kind: Kind; lang: Lang; index: PlaceIndex }) {
  const { count, other } = index
  if (lang !== 'en') {
    if (!count) return <p>{words(lang, 'none')} <a className="underline" href={localPath('en', kindRoot(kind))}>{words(lang, 'english')}</a></p>
    return <p>{messages[lang]['Tide stations']} · {count.toLocaleString(lang)}</p>
  }
  const noun = (k: Kind, n: number) => `${n.toLocaleString()} ${k === 'tide' ? 'tide' : 'current'} ${n === 1 ? 'station' : 'stations'}`
  return (
    <p>
      {noun(kind, count)}
      {other && (
        <>
          {' · '}
          <a href={localPath(lang, other.href)} className="text-sw-paper/90 underline hover:text-sw-leaf">
            {noun(kind === 'tide' ? 'current' : 'tide', other.count)}
          </a>
        </>
      )}
    </p>
  )
}
