import { words } from '#/lib/words'
import { messages } from '#/lib/messages'
import { HeadContent, Scripts, createRootRoute, useLocation } from '@tanstack/react-router'
import { APP_STORE_ID, slackwaterUrl } from '#/lib/links'
import { APP_BASE, DEFAULT_LANG, INDEXABLE, localPath, ORIGIN, splitLocalPath } from '#/lib/site'
import { Analytics } from '#/components/Analytics'
import { SiteFooter } from '#/components/SiteFooter'
import { SiteHeader, Wordmark } from '#/components/SiteHeader'
import appCss from '../styles.css?url'

export const SITE_TITLE = 'Tide and current predictions — Open Waters'

/** Shared by the meta description, og:description and the JSON-LD. */
export const SITE_DESCRIPTION =
  'Tide predictions for stations worldwide and tidal current predictions across the US and Canada, from Open Waters. Not for navigation.'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: SITE_TITLE },
      { name: 'theme-color', content: '#00121f' },
      // Origin-only referrers, as website/ANALYTICS.md requires.
      { name: 'referrer', content: 'strict-origin' },
      ...(INDEXABLE ? [] : [{ name: 'robots', content: 'noindex' }]),
      { name: 'description', content: SITE_DESCRIPTION },
      // Safari on iOS shows the App Store banner, or Open when the app is installed.
      { name: 'apple-itunes-app', content: `app-id=${APP_STORE_ID}` },

      // Unfurl card. Child routes override og:title/og:description by
      // property; every route sets its own og:url next to its canonical.
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'Open Waters' },
      { property: 'og:title', content: SITE_TITLE },
      { property: 'og:description', content: SITE_DESCRIPTION },
      { property: 'og:image', content: `${ORIGIN}/og/openwaters.png` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      {
        property: 'og:image:alt',
        content: 'Open Waters: open source marine software and data.',
      },
      // Twitter falls back to the og: tags for everything but the card type.
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      // The website's agent guidance, which covers these pages.
      { rel: 'describedby', href: `${ORIGIN}/llms.txt` },
      // Cut from the app's icon-1024.png (slackwater-ios AppIcon.appiconset) with
      // sips. Regenerate from that file if the app icon ever changes.
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: `${APP_BASE}favicon-32.png` },
      { rel: 'apple-touch-icon', href: `${APP_BASE}apple-touch-icon.png` },
    ],
  }),
  shellComponent: RootDocument,
  // Give an unpublished station link a way onward through the directory.
  notFoundComponent: NotFound,
})

function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:px-6 sm:pt-20">
      <h1 className="text-4xl font-semibold tracking-tight text-sw-paper sm:text-5xl">
        Not published
      </h1>
      <p className="mt-4 max-w-xl text-lg leading-snug text-sw-foam">
        There is no page here. If you followed a link to a station, that station isn't published
        yet. Browse the station directory to find the stations this website publishes.
      </p>
      <p className="mt-6 flex flex-wrap gap-4 text-sw-leaf underline underline-offset-4">
        <a href={localPath(DEFAULT_LANG, '/tides/')}>Tide stations</a>
        <a href={localPath(DEFAULT_LANG, '/currents/')}>Current stations</a>
        <a href={slackwaterUrl('/support/', 'not-found')}>Slackwater support</a>
      </p>
    </main>
  )
}

export function RootDocument({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  const lang = splitLocalPath(pathname)?.lang ?? DEFAULT_LANG
  return (
    <html lang={lang}>
      <head>
        <HeadContent />
      </head>
      <body className="bg-sw-page text-sw-foam font-sans antialiased">
        {lang === 'en' ? <SiteHeader pathname={pathname} /> : (
          <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
            <Wordmark />
            <nav className="flex gap-3">
              <a href={localPath(lang, '/tides/')} aria-current={pathname.startsWith('/tides/') ? 'page' : undefined}>{messages[lang].Tides}</a>
              <a href={localPath(lang, '/currents/')} aria-current={pathname.startsWith('/currents/') ? 'page' : undefined}>{messages[lang].Currents}</a>
            </nav>
          </header>
        )}
        {children}
        {lang === 'en' ? <SiteFooter /> : (
          <footer className="mx-auto max-w-5xl space-y-3 px-5 py-8 text-sm text-sw-steel">
            <p>{messages[lang]['Predictions are not observations — conditions vary with weather and river flow.']} <strong>{messages[lang]['Not for navigation.']}</strong></p>
            <a href={ORIGIN + '/license/#attribution'}>{words(lang, 'credits')}</a> · <a href={ORIGIN + '/privacy/'}>{words(lang, 'privacy')}</a> · © Open Water Software, LLC
          </footer>
        )}
        <Analytics />
        <Scripts />
      </body>
    </html>
  )
}
