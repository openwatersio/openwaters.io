import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteFooter } from './SiteFooter'
import { APP_STORE_REVIEW, slackwaterUrl } from '../lib/links'

const attr = (url: string) => url.replace(/&/g, '&amp;')

describe('shared site footer', () => {
  const html = renderToStaticMarkup(<SiteFooter />)
  const footer = html.match(/<footer[\s\S]*?<\/footer>/)![0]

  it('keeps the navigation warning in the footer', () => {
    expect(footer).toContain('Not for navigation')
  })

  it('groups the website footer links under its headings, as absolute links', () => {
    const groups = {
      Projects: ['https://openwaters.io/apps/', attr(slackwaterUrl('/?lang=en', 'station-footer')), 'https://openwaters.io/tides/en/', 'https://openwaters.io/currents/en/', 'https://openwaters.io/ais/'],
      Developers: ['https://openwaters.io/api/', 'https://openwaters.io/tides/database/', 'https://github.com/openwatersio'],
      'Compare AIS': ['https://openwaters.io/ais/compare/'],
      'Open Waters': ['https://openwaters.io/about/', 'https://openwaters.io/contact/', 'https://openwaters.io/privacy/'],
    }
    for (const [heading, destinations] of Object.entries(groups)) {
      const section = [...footer.matchAll(/<section[ >][\s\S]*?<\/section>/g)].find(([markup]) => markup.includes(`>${heading}</h2>`))?.[0]
      expect(section, heading).toBeDefined()
      for (const href of destinations) expect(section, heading).toContain(`href="${href}"`)
    }
    expect(footer).toContain('aria-label="Footer"')
    expect(footer).toContain('href="https://openwaters.io/"')
  })

  it('links nothing root-relative, since this Worker serves none of those pages', () => {
    expect(footer).not.toMatch(/href="\/(?!\/)/)
  })

  it('offers the app second: a rating, and the other ways to help on slackwater.xyz', () => {
    expect(html).toContain(`href="${APP_STORE_REVIEW}"`)
    expect(html).toContain(`href="${attr(slackwaterUrl('/support/#help', 'station-footer'))}"`)
  })
})
