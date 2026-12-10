import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Route, SITE_DESCRIPTION, SITE_TITLE } from './__root'

const head = (Route.options.head as () => { meta: Record<string, string>[]; links: Record<string, string>[] })()
const meta = (key: string) => head.meta.find((m) => m.property === key || m.name === key)?.content

describe('the root head', () => {
  it('names Open Waters as the site and describes predictions, not the app', () => {
    expect(meta('og:site_name')).toBe('Open Waters')
    expect(SITE_TITLE).toMatch(/Tide and current predictions/)
    expect(SITE_TITLE).not.toMatch(/App|iPhone/)
    expect(SITE_DESCRIPTION).not.toMatch(/App|iPhone/)
    expect(meta('og:image')).toMatch(/^https:\/\/openwaters\.io\/og\/[a-z-]+\.png$/)
  })

  it('asks crawlers not to index while the site is not launched', () => {
    expect(meta('robots')).toBe('noindex')
  })

  it('sends origin-only referrers and loads no tracker tag of its own', () => {
    expect(meta('referrer')).toBe('strict-origin')
    expect((head as { scripts?: unknown[] }).scripts).toBeUndefined()
  })

  it('keeps the App Store banner', () => {
    expect(meta('apple-itunes-app')).toMatch(/^app-id=\d+$/)
  })

  it('points describedby at a page that exists', () => {
    expect(head.links.find((l) => l.rel === 'describedby')?.href).toBe('https://openwaters.io/llms.txt')
  })
})

describe('the not-found page', () => {
  it('links only to the station directories and slackwater.xyz support', () => {
    const NotFound = Route.options.notFoundComponent as () => React.ReactElement
    const hrefs = [...renderToStaticMarkup(<NotFound />).matchAll(/href="([^"]*)"/g)].map((m) => m[1])
    expect(hrefs.filter((h) => h.startsWith('/'))).toEqual(['/tides/en/', '/currents/en/'])
    expect(hrefs.filter((h) => !h.startsWith('/')).every((h) => h.startsWith('https://slackwater.xyz/support/?'))).toBe(true)
  })
})
