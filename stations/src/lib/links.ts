import { SLACKWATER_SITE, type Lang } from './site'

export const APP_STORE_ID = '6813654837'

/**
 * A slackwater.xyz URL tagged with the openwaters.io placement that links to it.
 * Matches `slackwaterLink` in website/src/utils/slackwater-link.ts, so both
 * sites' referrals read the same in slackwater.xyz's analytics.
 */
export function slackwaterUrl(path: string, placement: string): string {
  const url = new URL(path, SLACKWATER_SITE)
  url.searchParams.set('utm_source', 'openwaters.io')
  url.searchParams.set('utm_medium', 'referral')
  url.searchParams.set('utm_content', placement)
  return url.toString()
}

// Pin English too, since the bare home page follows Slackwater's saved or browser language.
const landingPaths: Record<Lang, string> = {
  en: '/?lang=en',
  de: '/lang/de/',
  fr: '/lang/fr-CA/',
  es: '/lang/es-ES/',
}

export function slackwaterHome(lang: Lang, placement: string): string {
  return slackwaterUrl(landingPaths[lang], placement)
}

/** Joining this Google Group is how Android testers get Play test builds. */
export const ANDROID_TESTERS = 'https://groups.google.com/g/slackwater-android-testers'

// The six comparison pages repeat this URL in Markdown; keep them aligned.
export const APP_STORE = `https://apps.apple.com/app/slackwater-tides-current/id${APP_STORE_ID}`

export const TESTFLIGHT_BETA = 'https://testflight.apple.com/join/5gwh791N'

/** Opens the App Store's rating and review sheet; pricing, support and about repeat it in Markdown. */
export const APP_STORE_REVIEW = `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`

/**
 * The XTide/OpenCPN harmonics file from the database release this site is
 * built against. 1.0 betas are GitHub prereleases, so `releases/latest`
 * resolves to the older 0.x line; the pinned version names the right one.
 * A beta's asset is named for the date that ends its version. A version
 * without that date links to the release list instead of guessing an asset
 * name, because this module loads on every station page and must not throw.
 * The list, not `releases/latest`, so a prerelease such as an rc isn't sent
 * to the 0.x line.
 */
export function tcdLink(version: string): { url: string; date?: string } {
  const date = version.match(/(\d{8})$/)?.[1]
  return date
    ? { url: `https://github.com/openwatersio/slackwater-database/releases/download/v${version}/slackwater-${date}.tcd`, date }
    : { url: 'https://github.com/openwatersio/slackwater-database/releases' }
}

export const TCD = tcdLink(__DATABASE_VERSION__)
