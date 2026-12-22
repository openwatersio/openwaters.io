export const ORIGIN = 'https://openwaters.io'
/** Where the app's share links and Safari banner point; shipped apps parse only this host. */
export const SHARE_ORIGIN = 'https://slackwater.xyz'
/** The marketing site, for links to pricing, support and the explainers. */
export const SLACKWATER_SITE = 'https://slackwater.xyz'
export type Lang = 'en' | 'de' | 'fr' | 'es'
// Add a language here only after Bryan reviews its site copy.
export const LANGS: readonly Lang[] = ['en']

const regions = {
  de: ['de'],
  fr: ['fr', 'pm', 'gp', 'mq', 'gf', 're', 'yt', 'nc', 'pf', 'wf', 'bl', 'mf', 'tf'],
  es: ['mx', 'pr', 'es', 'ar', 'bo', 'cl', 'co', 'cr', 'cu', 'do', 'ec', 'gt', 'hn', 'ni', 'pa', 'pe', 'py', 'sv', 'uy', 've'],
}

/** Canonical database paths only. Country directories include eligible subdivisions. */
export function languagesFor(path: string, published = LANGS): Lang[] {
  const [, kind, country, region] = path.split('/')
  return published.filter(lang => {
    if (lang === 'en' || !country) return true
    // No current stations in QC, NB or US/PR in this catalogue. Never link an empty parent.
    if (kind === 'currents' && !region && (country === 'ca' || country === 'us')) return false
    if (country === 'ca') return lang === 'fr' && (!region || region === 'qc' || region === 'nb')
    if (country === 'us') return lang === 'es' && (!region || region === 'pr')
    return regions[lang].includes(country)
  })
}
export const DEFAULT_LANG: Lang = 'en'
/** The cookie that remembers the reader's chosen language; the redirect for addresses without one reads it. */
export const LANG_COOKIE = 'ow-lang'
/** Each language's own name, as the language menu lists it. */
export const LANG_NAMES: Record<Lang, string> = { en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español' }
/** Prefix for every URL that is not a page: built assets, preview images, the station index. */
export const APP_BASE = '/tides/_app/'
/** Whether search engines may index the pages. False adds the `X-Robots-Tag: noindex` header and the `noindex` meta tag. */
export const INDEXABLE = true

const KIND_PATH = /^\/(tides|currents)(\/.*)?$/
const LOCAL_PATH = /^\/(tides|currents)\/([^/]+)(\/.*)?$/

export function isLang(segment: string): segment is Lang {
  return (LANGS as readonly string[]).includes(segment)
}

/** Database route path to public path: '/tides/ca/bc/victoria/' -> '/tides/en/ca/bc/victoria/'. */
export function localPath(lang: Lang, path: string): string {
  const m = KIND_PATH.exec(path)
  if (!m) throw new Error(`Not a tide or current path: ${path}`)
  return `/${m[1]}/${lang}${m[2] ?? '/'}`
}

/** The reverse. Undefined when the first segment is not tides or currents, or the second is not a published language. */
export function splitLocalPath(pathname: string): { lang: Lang; path: string } | undefined {
  const m = LOCAL_PATH.exec(pathname)
  if (!m || !isLang(m[2])) return undefined
  return { lang: m[2], path: `/${m[1]}${m[3] ?? '/'}` }
}

/** Absolute URL of a page: ORIGIN + localPath(lang, path). */
export function pageUrl(lang: Lang, path: string): string {
  return ORIGIN + localPath(lang, path)
}

/**
 * Rewrites every link to a tide or current page in rendered HTML, for prose
 * written against database paths such as the pass guides. Links to anything
 * else, and absolute URLs, are left alone.
 */
export function localizeLinks(lang: Lang, html: string): string {
  return html.replace(/href="(\/(?:tides|currents)\/[^"]*)"/g, (_, path: string) => `href="${localPath(lang, path)}"`)
}
