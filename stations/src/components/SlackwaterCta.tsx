import { requiresBeta, WEB_ONLY_TIDE_SLUGS } from '#/lib/copy'
import { APP_STORE, slackwaterUrl, TESTFLIGHT_BETA } from '#/lib/links'
import { APP_BASE } from '#/lib/site'
import type { Station } from '#/lib/station'

/**
 * Where a page sends the reader to the app. `station` is absent on listings.
 * `placement` is the slackwater.xyz utm_content, so each page kind reads
 * separately in that site's analytics. Every station share needs a link home,
 * including web-only gauges.
 */
export function SlackwaterCta({ station, placement }: { station?: Station; placement: string }) {
  const webOnly = station?.kind === 'tide' && WEB_ONLY_TIDE_SLUGS.includes(station.slug)
  const beta = station ? requiresBeta(station.legacyId ?? station.id) : false
  // A computed page that carries a CHS identity pitches as a CHS page does:
  // nothing published says how the app answers for a Canadian station (#44),
  // so neither page says "offline".
  const pitch =
    beta && station
      ? `Try ${station.name} in the Slackwater beta on TestFlight.`
      : station && (station.source === 'chs' || station.chs)
        ? 'Slackwater shows tides and tidal currents on your phone — tides worldwide, currents across the US and Canada.'
        : 'Slackwater predicts tides and currents offline, on your phone — tides worldwide, currents across the US and Canada.'
  return (
    // Breaks out of the page's column to the viewport; the body clips the
    // overflow so a vertical scrollbar cannot make the page scroll sideways.
    <section className="relative left-1/2 mt-14 w-screen -translate-x-1/2 overflow-hidden bg-sw-navy-deep print:hidden">
      {/* The App Store listing's sky, one file so every placement shares it. */}
      <img
        src={`${APP_BASE}slackwater-sky.svg`}
        alt=""
        aria-hidden="true"
        width="1440"
        height="420"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="relative mx-auto max-w-5xl px-5 pb-32 pt-14 sm:px-6 sm:pb-36 sm:pt-16">
        {!webOnly && <p className="max-w-md text-xl font-medium leading-snug text-white sm:text-2xl">{pitch}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          {!webOnly && (
            <a
              href={beta ? TESTFLIGHT_BETA : APP_STORE}
              className="rounded-md bg-sw-leaf px-5 py-3 font-medium text-sw-navy-deep transition hover:bg-sw-leaf/90"
            >
              {beta ? 'Join the TestFlight beta' : 'Download on the App Store'}
            </a>
          )}
          <a
            href={slackwaterUrl('/', placement)}
            className="whitespace-nowrap font-medium text-white underline underline-offset-4 transition hover:text-sw-sunrise"
          >
            Slackwater
          </a>
        </div>
      </div>
    </section>
  )
}
