import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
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

const insideFolder = (href: string) =>
  href.startsWith('/tides/en/') || href.startsWith('/currents/en/') || href.startsWith('/tides/_app/')

/**
 * Links Task 1 left pointing at pages that were deleted from this package.
 * Task 5 rewrites them; delete this list, and the `it.fails` below, there.
 */
const DELETED_PAGES = new Set(['/', '/accuracy/', '/learn/slack-water/', '/stations/'])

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
    it(`${name} links only into the language folder, apart from pages deleted in Task 1`, async () => {
      const hrefs = internalHrefs(await html())
      expect(hrefs.length).toBeGreaterThan(0)
      expect(hrefs.filter((href) => !insideFolder(href) && !DELETED_PAGES.has(href))).toEqual([])
    })
  }

  // Task 5 rewrites the links to deleted pages; when it does, this starts
  // passing, and the marker comes off.
  it.fails('every page links only into the language folder (Task 5 removes the links to deleted pages)', async () => {
    for (const html of Object.values(pages)) {
      expect(internalHrefs(await html()).filter((href) => !insideFolder(href))).toEqual([])
    }
  })
})

describe('a CHS-only station page', () => {
  it('prints no clock time the server computed', async () => {
    // Its numbers come from DFO, fetched by the reader's browser; a time on the
    // served page would be one this site predicted.
    expect(await pages['a CHS-only station page']()).not.toMatch(/\d{1,2}:\d{2}\s?(AM|PM)/)
  })
})
