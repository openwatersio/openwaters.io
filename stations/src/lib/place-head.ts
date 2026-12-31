import { words } from './words'
import { messages } from './messages'
import { kindLabel, stationsLabel } from './copy'
import type { PlaceIndex } from './catalogue-server'
import { placeJsonLd } from './json-ld'
import { pageUrl, type Lang } from './site'
import type { Kind } from './station'

const stations = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'station' : 'stations'}`

/** What a searcher calls each kind's pages: the words the title leads with after the place. */
const WHAT: Record<Kind, string> = {
  tide: 'tide tables and tide charts',
  current: 'tidal currents and slack water',
}

/**
 * The head of a browse page, shared by the kind's index and every place
 * under it because they differ only in how deep the path runs.
 *
 * Place first, spelled out, and never after a preposition: a searcher types
 * "Washington tide tables", not "WA tide stations", and "Tide stations in
 * United States" wants an article the data cannot supply — "the Netherlands",
 * "the Bahamas" take one. The title carries the short name; the description
 * carries the country too, because "Georgia" alone is two places.
 */
export function placeHead(kind: Kind, lang: Lang, page: PlaceIndex, path: string) {
  const draft = lang === 'en' ? undefined : messages[lang]
  const subject = draft && (kind === 'tide' ? draft.tideTitle : draft.currentTitle)
  const title = subject ? [subject, page.title].filter(Boolean).join(' – ') : page.name
    ? `${page.name} ${WHAT[kind]} — ${stations(page.count)}`
    : kind === 'tide'
      ? `Tide tables and tide charts worldwide — ${stations(page.count)}`
      : `Tidal currents and slack water in the United States and Canada — ${stations(page.count)}`
  const other = page.other
    ? ` ${kind === 'tide' ? 'Tidal currents' : 'Tide tables'} too, at ${stations(page.other.count)}.`
    : ''
  const description = draft ? [page.title, draft[stationsLabel(kind)], page.count.toLocaleString(lang)].filter(Boolean).join(' · ') : page.name
    ? `${page.title}: ${kind === 'tide' ? 'tide times and charts' : 'tidal current predictions and slack water times'} for ${stations(page.count)}.${other}`
    : kind === 'tide'
      ? 'Browse tide tables and tide charts worldwide. Find a station by country to see high and low tide times, tide heights, and 7-day predictions with Slackwater.'
      : 'Every tidal current station Slackwater predicts, by country.'
  const canonical = pageUrl(lang, path)
  // Database paths in, public paths out: `placeJsonLd` puts the language on each.
  const links = [
    ...page.places.map((p) => ({ href: p.href, name: p.name })),
    ...page.rows.map((r) => ({ href: r.path, name: r.name })),
  ]
  const root = messages[lang][stationsLabel(kind)]
  return {
    links: [{ rel: 'canonical', href: canonical }],
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      ...(draft ? [{ property: 'og:image:alt', content: words(lang, 'name') }] : []),
      { property: 'og:description', content: description },
      { property: 'og:url', content: canonical },
    ],
    scripts: placeJsonLd({ title: page.title ?? root, name: page.name ?? messages[lang][kindLabel(kind)], crumbs: page.crumbs, links }, lang, path).map((json) => ({
      type: 'application/ld+json',
      children: JSON.stringify(json),
    })),
  }
}
