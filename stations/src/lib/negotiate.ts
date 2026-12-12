import { DEFAULT_LANG, LANG_COOKIE, LANGS, isLang, localPath, type Lang } from './site'

/** Accept-Language tags by descending q, primary subtags only. Malformed entries are dropped. */
function acceptedLanguages(header: string | null): string[] {
  if (!header) return []
  const out: { tag: string; q: number }[] = []
  for (const part of header.split(',')) {
    const [range, ...params] = part.split(';').map((s) => s.trim())
    const tag = /^([A-Za-z]{1,8})(?:-[A-Za-z0-9]{1,8})*$/.exec(range ?? '')?.[1]?.toLowerCase()
    if (!tag) continue
    let q = 1
    for (const param of params) {
      const m = /^q=(\d(?:\.\d{0,3})?)$/i.exec(param)
      if (m) q = Number(m[1])
    }
    if (q > 0) out.push({ tag, q })
  }
  return out.sort((a, b) => b.q - a.q).map((e) => e.tag)
}

function cookieValue(cookie: string | null): string | undefined {
  for (const pair of cookie?.split(';') ?? []) {
    const eq = pair.indexOf('=')
    if (eq > 0 && pair.slice(0, eq).trim() === LANG_COOKIE) return pair.slice(eq + 1).trim()
  }
  return undefined
}

/** The reader's language among `available`: a valid cookie value first, then Accept-Language by q-value, then English. */
export function pickLang(available: readonly Lang[], acceptLanguage: string | null, cookie: string | null): Lang {
  const saved = cookieValue(cookie)
  const chosen = saved && available.find((lang) => lang === saved)
  if (chosen) return chosen
  for (const tag of acceptedLanguages(acceptLanguage)) {
    const hit = available.find((lang) => lang === tag)
    if (hit) return hit
  }
  return DEFAULT_LANG
}

const KIND_PATH = /^\/(tides|currents)(\/.*)?$/
const KIND_LANG = /^\/(?:tides|currents)\/([^/]+)$/
const MOMENT = /^(.*\/)(\d{4}-\d\d-\d\dT[^/]*)$/

const HEADERS = { vary: 'Accept-Language, Cookie', 'cache-control': 'private, no-store' }

/**
 * Answers a tide or current path that names no language, or returns undefined when the path names one.
 * 302 to the current page in the picked language, in one hop: a flat slug or former path goes
 * straight to its nested page, and a shared moment stays on the end. 404 when the catalogue has nothing there.
 */
export async function languageRedirect(
  request: Request,
  languagesFor: (path: string) => readonly Lang[] = () => LANGS,
): Promise<Response | undefined> {
  const url = new URL(request.url)
  const kindMatch = KIND_PATH.exec(url.pathname)
  if (!kindMatch) return undefined
  const kind = kindMatch[1] === 'tides' ? 'tide' : 'current'
  const second = url.pathname.split('/')[2]
  if (second === '_app' || (second !== undefined && isLang(second) && url.pathname.split('/').length > 3)) return undefined
  const segment = KIND_LANG.exec(url.pathname)?.[1]
  if (segment && isLang(segment)) {
    // `/tides/en` is the kind's root: finish it with the slash rather than leave it to the router.
    return new Response(null, { status: 302, headers: { ...HEADERS, location: `${url.pathname}/${url.search}` } })
  }

  let path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`
  let moment = ''
  const m = MOMENT.exec(url.pathname)
  if (m) {
    path = m[1]
    moment = m[2]
  }
  // Loaded here, not at the top: the catalogue is megabytes the Worker must not decode at startup.
  const { resolvePath } = await import('./catalogue-server')
  const found = await resolvePath({ data: { kind, path } })
  if (!found) return new Response('Not found', { status: 404, headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' } })
  const target = found.page === 'station' ? found.station.path : found.path
  const lang = pickLang(languagesFor(target), request.headers.get('accept-language'), request.headers.get('cookie'))
  const tail = found.page === 'place' ? '' : moment
  return new Response(null, { status: 302, headers: { ...HEADERS, location: localPath(lang, target) + tail + url.search } })
}
