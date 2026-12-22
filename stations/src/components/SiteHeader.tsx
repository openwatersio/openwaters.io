import { ORIGIN } from '#/lib/site'

/**
 * openwaters.io's header, rebuilt from website/src/components/layout/Header.astro.
 * Keep the sections in step with that file's `navItems`. Every link is absolute:
 * this Worker serves only the station pages, so a root-relative link would
 * name a page it does not have.
 *
 * Two departures from the website's: it scrolls away with the page rather than
 * staying fixed, so the station pages keep their own top spacing, and the phone
 * menu is a `<details>` so it opens without the website's script.
 */
const SECTIONS = [
  ['Apps', '/apps/'],
  ['Tides', '/tides/en/'],
  ['Currents', '/currents/en/'],
  ['Charts', '/charts/'],
  ['AIS', '/ais/'],
  ['Sky', '/sky/'],
  ['Bathymetry', '/bathymetry/'],
  ['API', '/api/'],
  ['About', '/about/'],
] as const

const DISCORD = 'https://discord.gg/HTdZ4s9unG'
const GITHUB = 'https://github.com/openwatersio'

// The Material Design Icons the website's header draws, from @iconify-json/mdi.
const ICONS = {
  discord:
    'm22 24l-5.25-5l.63 2H4.5A2.5 2.5 0 0 1 2 18.5v-15A2.5 2.5 0 0 1 4.5 1h15A2.5 2.5 0 0 1 22 3.5V24M12 6.8c-2.68 0-4.56 1.15-4.56 1.15c1.03-.92 2.83-1.45 2.83-1.45l-.17-.17c-1.69.03-3.22 1.2-3.22 1.2c-1.72 3.59-1.61 6.69-1.61 6.69c1.4 1.81 3.48 1.68 3.48 1.68l.71-.9c-1.25-.27-2.04-1.38-2.04-1.38S9.3 14.9 12 14.9s4.58-1.28 4.58-1.28s-.79 1.11-2.04 1.38l.71.9s2.08.13 3.48-1.68c0 0 .11-3.1-1.61-6.69c0 0-1.53-1.17-3.22-1.2l-.17.17s1.8.53 2.83 1.45c0 0-1.88-1.15-4.56-1.15m-2.07 3.79c.65 0 1.18.57 1.17 1.27c0 .69-.52 1.27-1.17 1.27c-.64 0-1.16-.58-1.16-1.27c0-.7.51-1.27 1.16-1.27m4.17 0c.65 0 1.17.57 1.17 1.27c0 .69-.52 1.27-1.17 1.27c-.64 0-1.16-.58-1.16-1.27c0-.7.51-1.27 1.16-1.27Z',
  github:
    'M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5c.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34c-.46-1.16-1.11-1.47-1.11-1.47c-.91-.62.07-.6.07-.6c1 .07 1.53 1.03 1.53 1.03c.87 1.52 2.34 1.07 2.91.83c.09-.65.35-1.09.63-1.34c-2.22-.25-4.55-1.11-4.55-4.92c0-1.11.38-2 1.03-2.71c-.1-.25-.45-1.29.1-2.64c0 0 .84-.27 2.75 1.02c.79-.22 1.65-.33 2.5-.33s1.71.11 2.5.33c1.91-1.29 2.75-1.02 2.75-1.02c.55 1.35.2 2.39.1 2.64c.65.71 1.03 1.6 1.03 2.71c0 3.82-2.34 4.66-4.57 4.91c.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2',
  menu: 'M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z',
}

function Icon({ name, className }: { name: keyof typeof ICONS; className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d={ICONS[name]} />
    </svg>
  )
}

/** The website's Logo.astro: two rings in the accent colours. */
export function Logo({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path
        className="text-ow-accent"
        d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"
      />
      <path
        className="text-ow-accent-hover"
        d="M12 6c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm0 10c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z"
      />
    </svg>
  )
}

/** The wordmark, which the footer repeats. */
export function Wordmark() {
  return (
    <a
      href={`${ORIGIN}/`}
      className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-ow-fg-strong hover:text-ow-fg-strong"
    >
      <Logo className="size-8" />
      Open Waters
    </a>
  )
}

const iconLink =
  '-m-2 rounded-lg p-2 text-ow-fg-muted transition-colors hover:text-ow-fg-strong focus-visible:outline-2 focus-visible:outline-ow-accent'

export function SiteHeader({ pathname }: { pathname: string }) {
  return (
    <header className="relative z-50 px-4 py-3 font-ow sm:px-6 lg:px-8 print:hidden">
      <nav aria-label="Open Waters" className="mx-auto flex max-w-7xl items-center justify-between gap-6">
        <Wordmark />

        <ul className="hidden items-center gap-7 text-sm lg:flex">
          {SECTIONS.map(([name, path]) => (
            <li key={path}>
              <a
                href={`${ORIGIN}${path}`}
                aria-current={pathname.startsWith(path) ? 'page' : undefined}
                className={`font-medium transition-colors hover:text-ow-fg-strong ${pathname.startsWith(path) ? 'text-ow-fg-strong' : 'text-ow-fg-muted'}`}
              >
                {name}
              </a>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-4 lg:flex">
          <a href={DISCORD} target="_blank" rel="noopener noreferrer" aria-label="Discord" title="Join us on Discord" className={iconLink}>
            <Icon name="discord" className="size-5" />
          </a>
          <a href={GITHUB} target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="View on GitHub" className={iconLink}>
            <Icon name="github" className="size-5" />
          </a>
        </div>

        <details className="group lg:hidden">
          <summary aria-label="Menu" className={`block cursor-pointer list-none [&::-webkit-details-marker]:hidden ${iconLink}`}>
            <Icon name="menu" className="size-6" />
          </summary>
          <ul className="absolute inset-x-0 top-full space-y-1 border-b border-ow-line bg-ow-canvas/75 px-4 pb-3 backdrop-blur-lg sm:px-6">
            {SECTIONS.map(([name, path]) => (
              <li key={path}>
                <a
                  href={`${ORIGIN}${path}`}
                  aria-current={pathname.startsWith(path) ? 'page' : undefined}
                  className={`block rounded-lg px-3 py-2 font-medium ${pathname.startsWith(path) ? 'bg-ow-surface text-ow-fg-strong' : 'text-ow-fg-muted hover:bg-ow-surface hover:text-ow-fg-strong'}`}
                >
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </nav>
    </header>
  )
}
