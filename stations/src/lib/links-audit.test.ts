import { languagesFor, splitLocalPath } from './site'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { DEVELOPER_LINKS } from '#/components/StationIndex'
import { Directory, loadDirectory } from '../routes/-directory'

// The lookup is a server function, which needs a Start server context a unit
// test has none of. Run its handler directly against the real catalogue.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder: any = { validator: () => builder, handler: (run: any) => (args: any) => Promise.resolve(run(args)) }
    return builder
  },
}))

/** Every `href` and `src` that stays on this origin: one leading slash, not `//host`. */
function internalHrefs(html: string): string[] {
  return [...html.matchAll(/\b(?:href|src)="(\/(?!\/)[^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, '&'))
}

/** The kind roots' "For developers" links go to the website's own pages, on purpose. */
const WEBSITE_LINKS: string[] = Object.values(DEVELOPER_LINKS).flatMap((links) => links.map((l) => l.href))

const insideFolder = (href: string) => {
  if (href.startsWith('/tides/_app/') || WEBSITE_LINKS.includes(href)) return true
  const page = splitLocalPath(href)
  return page && languagesFor(page.path).includes(page.lang)
}

const render = async (kind: 'tide' | 'current', splat: string | undefined) =>
  renderToStaticMarkup(createElement(Directory, { kind, page: await loadDirectory(kind, 'en', splat) }))

const pages = {
  'a bundled station page': () => render('tide', 'us/wa/seattle'),
  'a CHS-only station page': () => render('current', 'ca/bc/dodd-narrows'),
  'a subdivision page': () => render('tide', 'us/wa'),
  'a country page': () => render('tide', 'us'),
  'the tide root': () => render('tide', undefined),
  'the current root': () => render('current', undefined),
}

describe('internal links', () => {
  for (const [name, html] of Object.entries(pages)) {
    it(`${name} links only into the language folder`, async () => {
      const hrefs = internalHrefs(await html())
      expect(hrefs.length).toBeGreaterThan(0)
      expect(hrefs.filter((href) => !insideFolder(href))).toEqual([])
    })
  }
})

describe('a CHS-only station page', () => {
  it('prints no clock time the server computed', async () => {
    // Its numbers come from DFO, fetched by the reader's browser; a time on the
    // served page would be one this site predicted.
    expect(await pages['a CHS-only station page']()).not.toMatch(/\d{1,2}:\d{2}\s?(AM|PM)/)
  })
})
