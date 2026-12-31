import { describe, expect, it, vi } from 'vitest'
import { isAnalyticsHost, sanitizePayload, startAnalytics } from './analytics'

const pages = ['/tides/en/', '/tides/en/ca/', '/currents/en/us/wa/']
const view = (u: string, r?: string) => sanitizePayload({ n: 'pageview', u, r, p: { secret: 'x' }, extra: 1 }, pages)

describe('where tracking runs', () => {
  it('is openwaters.io and www only', () => {
    expect(isAnalyticsHost('openwaters.io')).toBe(true)
    expect(isAnalyticsHost('www.openwaters.io')).toBe(true)
    expect(isAnalyticsHost('localhost')).toBe(false)
    expect(isAnalyticsHost('pr-1-openwaters-stations.brandon-782.workers.dev')).toBe(false)
    expect(isAnalyticsHost('openwaters.io.evil.example')).toBe(false)
  })
})

describe('sanitizePayload', () => {
  it('keeps a listed page and builds a new payload without unknown fields', () => {
    expect(view('https://openwaters.io/tides/en/ca/?q=1#frag')).toEqual({ n: 'pageview', v: 36, d: 'openwaters.io', u: 'https://openwaters.io/tides/en/ca/', r: null })
  })

  it.each(['/tides/en/ca/bc/victoria/', '/currents/en/us/wa/deception-pass-narrows/'])(
    'keeps the canonical page %s through browser and Worker sanitization',
    (path) => {
      const u = 'https://openwaters.io' + path
      const browser = sanitizePayload({ n: 'pageview', u: u + '?key=private#secret', r: u }, pages, path)!
      expect(browser.u).toBe(u)
      expect(browser.r).toContain('/_redacted/')
      expect(sanitizePayload(browser, [...pages, path])?.u).toBe(u)
      expect(sanitizePayload(browser, pages)?.u).toContain('/_redacted/')
      expect(sanitizePayload({ n: 'pageview', u: u + '2026-09-27T10:00-04:00' }, pages, path)?.u).toContain('/_redacted/')
    },
  )

  it('groups unlisted paths by kind and language', () => {
    expect(view('https://openwaters.io/tides/en/ca/bc/victoria-1234/')?.u).toBe('https://openwaters.io/tides/en/_redacted/')
    expect(view('https://openwaters.io/currents/en/us/wa/deception-pass/')?.u).toBe('https://openwaters.io/currents/en/_redacted/')
  })

  it('reports an unknown path as /404/', () => {
    expect(view('https://openwaters.io/other/')?.u).toBe('https://openwaters.io/404/')
  })

  it('keeps only approved acquisition values', () => {
    expect(view('https://openwaters.io/tides/en/?utm_source=Google&utm_medium=bad&utm_campaign=x&ref=bing')?.u).toBe('https://openwaters.io/tides/en/?utm_source=google&ref=bing')
  })

  it('rejects other hosts, schemes, credentials and unknown events', () => {
    expect(view('https://example.com/tides/en/')).toBeNull()
    expect(view('http://openwaters.io/tides/en/')).toBeNull()
    expect(view('https://user:pw@openwaters.io/tides/en/')).toBeNull()
    expect(sanitizePayload({ n: 'custom', u: 'https://openwaters.io/tides/en/' }, pages)).toBeNull()
  })

  it('reduces referrers to approved site roots and redacts same-site paths', () => {
    expect(view('https://openwaters.io/tides/en/', 'https://www.google.com/search?q=secret')?.r).toBe('https://google.com/')
    expect(view('https://openwaters.io/tides/en/', 'https://news.example/a?b=c')?.r).toBeNull()
    expect(view('https://openwaters.io/tides/en/', 'https://user:pw@google.com/')?.r).toBeNull()
    expect(view('https://openwaters.io/tides/en/', 'https://openwaters.io/ais/token/?key=secret')?.r).toBe('https://openwaters.io/')
    expect(view('https://openwaters.io/tides/en/', 'https://openwaters.io/tides/en/ca/bc/victoria-1234/')?.r).toBe('https://openwaters.io/tides/en/_redacted/')
  })
})

it('reads the current canonical link on each pageview without sending the station list to the browser', () => {
  const link = { href: 'https://openwaters.io/tides/en/ca/bc/victoria/' }
  const tracker = vi.fn()
  vi.stubGlobal('window', { location: { hostname: 'openwaters.io' }, plausible: tracker })
  vi.stubGlobal('document', {
    querySelector: (selector: string) => selector === 'link[rel="canonical"]' ? link : null,
    createElement: () => ({}),
    head: { append: vi.fn() },
  })
  try {
    startAnalytics(pages)
    const transform = window.plausible!.o!.transformRequest as (payload: object) => { u: string }
    const track = (u: string) => transform({ n: 'pageview', u }).u
    expect(track(link.href + '?private=1')).toBe(link.href)
    const previous = link.href
    link.href = 'https://openwaters.io/currents/en/us/wa/deception-pass-narrows/'
    expect(track(link.href)).toBe(link.href)
    expect(track(previous)).toBe('https://openwaters.io/tides/en/_redacted/')
  } finally {
    vi.unstubAllGlobals()
  }
})
