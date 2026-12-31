import { APP_STORE_REVIEW, slackwaterHome, slackwaterUrl } from '../lib/links'
import { ORIGIN } from '../lib/site'
import { Wordmark } from './SiteHeader'

/** Where a footer link to slackwater.xyz says it came from. */
const PLACEMENT = 'station-footer'

const site = (path: string) => `${ORIGIN}${path}`

/**
 * openwaters.io's footer columns, from website/src/components/layout/Footer.astro
 * and the AIS comparison links in website/src/utils/ais-comparisons.ts. Keep
 * them in step with those files; links are absolute for the reason the header's
 * are.
 */
const COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: 'Projects',
    links: [
      ['Apps', site('/apps/')],
      ['Slackwater', slackwaterHome('en', PLACEMENT)],
      ['Tides', site('/tides/en/')],
      ['Currents', site('/currents/en/')],
      ['Charts', site('/charts/')],
      ['AIS', site('/ais/')],
      ['AIS vessels', site('/ais/vessels')],
      ['Sky', site('/sky/')],
      ['Bathymetry', site('/bathymetry/')],
    ],
  },
  {
    title: 'Developers',
    links: [
      ['API reference', site('/api/')],
      ['Tide database', site('/tides/database/')],
      ['GitHub', 'https://github.com/openwatersio'],
      ['Discord', 'https://discord.gg/HTdZ4s9unG'],
    ],
  },
  {
    title: 'Compare AIS',
    links: [
      ['vs aisstream.io', site('/ais/vs/aisstream/')],
      ['aisstream.io alternatives', site('/ais/alternatives/aisstream/')],
      ['vs AISHub', site('/ais/vs/aishub/')],
      ['vs VesselFinder API', site('/ais/vs/vesselfinder/')],
      ['vs Datalastic', site('/ais/vs/datalastic/')],
      ['Compare AIS APIs', site('/ais/compare/')],
    ],
  },
  {
    title: 'Open Waters',
    links: [
      ['About', site('/about/')],
      ['Updates', site('/updates/')],
      ['Contact', site('/contact/')],
      ['License', site('/license/')],
      ['Privacy', site('/privacy/')],
    ],
  },
]

const muted = 'text-ow-fg-muted transition-colors hover:text-ow-fg-strong'

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-ow-line bg-ow-well font-ow print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="mb-12 max-w-3xl text-sm leading-relaxed text-ow-fg-muted">
          Predictions are not observations — conditions vary with weather and river flow.{' '}
          <strong className="font-semibold text-ow-fg-strong">Not for navigation.</strong>
        </p>
        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-10 md:grid-cols-4 lg:grid-cols-[1.4fr_repeat(4,1fr)]"
        >
          <div className="col-span-full lg:col-span-1">
            <Wordmark />
            <p className="mt-3 max-w-xs text-sm text-ow-fg-faint">Open source marine software and data.</p>
          </div>
          {COLUMNS.map(({ title, links }) => (
            <section key={title}>
              <h2 className="mb-4 font-ow-mono text-[11px] font-normal uppercase tracking-[0.16em] text-ow-fg-faint">
                {title}
              </h2>
              <ul className="space-y-2.5 text-sm">
                {links.map(([label, href]) => (
                  <li key={href}>
                    <a href={href} className={muted}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>

        <p className="mt-12 text-sm text-ow-fg-faint">
          Has Slackwater helped you?{' '}
          <a href={APP_STORE_REVIEW} className={muted}>
            Rate it on the App Store
          </a>{' '}
          or see{' '}
          <a href={slackwaterUrl('/support/#help', PLACEMENT)} className={muted}>
            other ways to help
          </a>
          .
        </p>

        <div className="mt-6 flex flex-col gap-3 border-t border-ow-line pt-6 text-sm text-ow-fg-faint sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Open Water Software, LLC. Some rights reserved.{' '}
            <a href={site('/license/')} className={muted}>
              View license
            </a>
          </p>
          <p className="font-ow-mono text-[11px] uppercase tracking-[0.16em]">Predictions · not for navigation</p>
        </div>
      </div>
    </footer>
  )
}
