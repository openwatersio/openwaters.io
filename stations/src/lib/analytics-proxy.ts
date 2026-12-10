const PLAUSIBLE = 'https://plausible.io'

/**
 * The basic tracker, not the outbound-links variant: website/ANALYTICS.md
 * keeps automatic outbound collection off so raw destination URLs are never sent.
 */
export const PLAUSIBLE_SCRIPT = `${PLAUSIBLE}/js/script.js`

/**
 * Headers dropped from the event request. website/ANALYTICS.md forwards no raw
 * HTTP referrer, cookies or credentials. Every other header passes, including
 * the CF-set X-Forwarded-For that Plausible reads to count unique visitors.
 */
export const EVENT_HEADERS_DROPPED = ['cookie', 'authorization', 'referer']

/** Nitro route rules for the two first-party analytics paths under `base`. */
export function analyticsRouteRules(base: string) {
  return {
    [`${base}js/script.js`]: { proxy: PLAUSIBLE_SCRIPT },
    [`${base}api/event`]: { proxy: { to: `${PLAUSIBLE}/api/event`, filterHeaders: EVENT_HEADERS_DROPPED } },
  }
}
