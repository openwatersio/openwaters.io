import type { Station } from './station'
import { ORIGIN, LANGS, languagesFor, pageUrl, type Lang } from './site'

/** A W3C date (YYYY-MM-DD) for a database path such as `/tides/us/wa/`. */
export type Lastmod = (path: string, lang: Lang) => string

export function sitemapIndex(files: string[]) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    ['sitemap.xml', ...files].map(file => `  <sitemap><loc>${ORIGIN}/${file}</loc></sitemap>\n`).join('') +
    '</sitemapindex>\n'
}

function alternates(path: string, available: Lang[]) {
  const fallback = /^\/(tides|currents)\/$/.test(path) ? ORIGIN + path : pageUrl('en', path)
  return available.map(code => `<xhtml:link rel="alternate" hreflang="${code}" href="${pageUrl(code, path)}"/>`).join('') +
    `<xhtml:link rel="alternate" hreflang="x-default" href="${fallback}"/>`
}

const urlset = (paths: string[], lang: Lang, lastmod: Lastmod, published: readonly Lang[]) =>
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  paths.filter(p => languagesFor(p, published).includes(lang)).map((p) => `  <url><loc>${pageUrl(lang, p)}</loc><lastmod>${lastmod(p, lang)}</lastmod>${alternates(p, languagesFor(p, published))}</url>\n`).join('') +
  '</urlset>\n'

// No /currents/<slug>/<instant> URLs here on purpose: that path is unbounded
// and every instant canonicalises back to its bare station URL, so listing
// them would just hand crawlers an infinite space to fall into.

/**
 * One urlset per kind, keyed by where it is served: `tides/en/sitemap.xml` and
 * `currents/en/sitemap.xml`. `places` are database paths (the browse pages); `lastmod`
 * is asked for the same database path.
 */
export function buildSitemaps(
  lang: Lang,
  stations: Station[],
  places: string[],
  lastmod: Lastmod,
  published: readonly Lang[] = LANGS,
): Record<string, string> {
  const files: Record<string, string> = {}
  for (const [root, kind] of [['tides', 'tide'], ['currents', 'current']] as const) {
    const paths = [
      ...places.filter((p) => p.startsWith(`/${root}/`)),
      ...stations.filter((s) => s.kind === kind).map((s) => s.path),
    ]
    files[`${root}/${lang}/sitemap.xml`] = urlset(paths, lang, lastmod, published)
  }
  return files
}
