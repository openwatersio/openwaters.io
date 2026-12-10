import type { Station } from './station'
import { pageUrl, type Lang } from './site'

/** A W3C date (YYYY-MM-DD) for a database path such as `/tides/us/wa/`. */
export type Lastmod = (path: string) => string

const urlset = (paths: string[], lang: Lang, lastmod: Lastmod) =>
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  paths.map((p) => `  <url><loc>${pageUrl(lang, p)}</loc><lastmod>${lastmod(p)}</lastmod></url>\n`).join('') +
  '</urlset>\n'

// No /currents/<slug>/<instant> URLs here on purpose: that path is unbounded
// and every instant canonicalises back to its bare station URL, so listing
// them would just hand crawlers an infinite space to fall into.

/**
 * One urlset per kind, keyed by where it is served: `tides/en/sitemap.xml` and
 * `currents/en/sitemap.xml`. Each language folder carries its own, so no index
 * file is needed. `places` are database paths (the browse pages); `lastmod`
 * is asked for the same database path.
 */
export function buildSitemaps(
  lang: Lang,
  stations: Station[],
  places: string[],
  lastmod: Lastmod,
): Record<string, string> {
  const files: Record<string, string> = {}
  for (const [root, kind] of [['tides', 'tide'], ['currents', 'current']] as const) {
    const paths = [
      ...places.filter((p) => p.startsWith(`/${root}/`)),
      ...stations.filter((s) => s.kind === kind).map((s) => s.path),
    ]
    files[`${root}/${lang}/sitemap.xml`] = urlset(paths, lang, lastmod)
  }
  return files
}
