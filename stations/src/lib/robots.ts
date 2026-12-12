import { INDEXABLE } from './site'

const NOINDEX = 'noindex'

/** Adds `X-Robots-Tag: noindex` until launch (INDEXABLE), and passes the response through untouched after. */
export function withRobots(response: Response): Response {
  if (INDEXABLE) return response
  // A redirect or a proxied response has immutable headers, so copy rather than set.
  const headers = new Headers(response.headers)
  headers.set('x-robots-tag', NOINDEX)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

/**
 * The Cloudflare `_headers` file for the static assets, which the Worker never sees.
 *
 * Only the noindex rule: Nitro's Cloudflare preset appends its immutable cache
 * rule for built assets to an existing `_headers`, unless the file already has
 * a fallback line written as `/* ` with a trailing space. This one is written
 * `/*` alone so Nitro still merges its rule in; the output audit checks both.
 */
export function buildHeaders(indexable: boolean = INDEXABLE): string {
  return indexable ? '' : `/*\n  X-Robots-Tag: ${NOINDEX}\n`
}
