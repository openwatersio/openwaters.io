// IndexNow tells Bing, Yandex, Naver, Seznam and the other participating engines
// which URLs exist, instead of leaving it to their next sitemap crawl. One
// submission to api.indexnow.org is shared with all of them.
// https://www.indexnow.org/documentation
import { ORIGIN } from './site.ts'

/** Public by design: engines verify it by fetching `/<key>.txt` from the site. A key belongs to one host. */
export const INDEXNOW_KEY = '896f2030dec6576f2100a6c738c8f87f'
export const HOST = new URL(ORIGIN).host
export const ENDPOINT = 'https://api.indexnow.org/indexnow'
/** The protocol's limit per request. */
export const BATCH = 10_000

/** The sitemaps whose URLs `all` submits. */
export const SITEMAPS = [`${ORIGIN}/tides/en/sitemap.xml`, `${ORIGIN}/currents/en/sitemap.xml`]

/** The <loc> of every <url> in one sitemap. */
export function sitemapUrls(xml: string): string[] {
  return [...xml.matchAll(/<url>[\s\S]*?<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim().replace(/&amp;/g, '&'))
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
