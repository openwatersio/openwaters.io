// IndexNow tells Bing, Yandex, Naver, Seznam and the other participating engines
// which URLs exist, instead of leaving it to their next sitemap crawl. One
// submission to api.indexnow.org is shared with all of them.
// https://www.indexnow.org/documentation
import { ORIGIN, LANGS } from './site.ts'

/** Public by design: engines verify it by fetching `/<key>.txt` from the site. A key belongs to one host. */
export const INDEXNOW_KEY = '896f2030dec6576f2100a6c738c8f87f'
export const HOST = new URL(ORIGIN).host
export const ENDPOINT = 'https://api.indexnow.org/indexnow'
/** The protocol's limit per request. */
export const BATCH = 10_000

/** The live station sitemaps, whose URLs `all` submits. */
export const SITEMAPS = LANGS.flatMap(lang => [`${ORIGIN}/tides/${lang}/sitemap.xml`, `${ORIGIN}/currents/${lang}/sitemap.xml`])
/** Where the build writes each of SITEMAPS, relative to `stations/`. */
export const BUILT_SITEMAPS = SITEMAPS.map((url) => `.output/public${new URL(url).pathname}`)

/** The URLs a sitemap may list: the pages under its own folder. */
export const sitemapPrefix = (sitemap: string) => sitemap.slice(0, sitemap.lastIndexOf('/') + 1)

/**
 * The <loc> of every <url> in the sitemap served at `sitemap`. Throws unless the
 * whole urlset is there, with every <url> naming one page under the sitemap's
 * own folder. Read leniently, an error page, a cut-off response or the other
 * kind's sitemap would make thousands of stations look added or removed.
 */
export function sitemapUrls(xml: string, sitemap: string): string[] {
  if (!xml.includes('<urlset') || !xml.trimEnd().endsWith('</urlset>')) throw new Error('not a whole sitemap')
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1])
  if (entries.length === 0) throw new Error('the sitemap has no URLs')
  const prefix = sitemapPrefix(sitemap)
  return entries.map((entry) => {
    const url = /<loc>([^<]*)<\/loc>/.exec(entry)?.[1].trim().replace(/&amp;/g, '&')
    if (!url || /\s/.test(url) || !url.startsWith(prefix)) throw new Error(`not a page under ${prefix}: ${entry.trim()}`)
    return url
  })
}

/**
 * The URLs in one list and not the other, once each and sorted. IndexNow takes
 * both: an added page to crawl, and a removed one to re-fetch and find gone or
 * redirected.
 */
export function changedUrls(live: string[], built: string[]): string[] {
  const before = new Set(live)
  const after = new Set(built)
  return [...[...before].filter((url) => !after.has(url)), ...[...after].filter((url) => !before.has(url))].sort()
}

/** The request bodies for `urls`, at most BATCH each. */
export function payloads(urls: string[]) {
  const out = []
  for (let i = 0; i < urls.length; i += BATCH) {
    out.push({
      host: HOST,
      key: INDEXNOW_KEY,
      keyLocation: `${ORIGIN}/${INDEXNOW_KEY}.txt`,
      urlList: urls.slice(i, i + BATCH),
    })
  }
  return out
}

/** Compare against the live editions, including when a deploy adds or retires a language. */
export function stationSitemaps(xml: string): string[] {
  if (!xml.includes('<sitemapindex') || !xml.trimEnd().endsWith('</sitemapindex>')) throw Error('Incomplete sitemap index')
  const maps = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim()).filter(url => url !== ORIGIN + '/sitemap.xml')
  const languages = new Set(['en'])
  for (const url of maps) {
    const match = /^\/(tides|currents)\/([a-z]{2})\/sitemap\.xml$/.exec(url.slice(ORIGIN.length))
    if (!url.startsWith(ORIGIN) || !match) throw Error('Unexpected sitemap: ' + url)
    languages.add(match[2])
  }
  for (const lang of languages) {
    for (const kind of ['tides', 'currents']) {
      if (!maps.includes(`${ORIGIN}/${kind}/${lang}/sitemap.xml`)) throw Error('Missing sitemap for ' + lang)
    }
  }
  return maps
}
