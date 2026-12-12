import { describe, expect, it } from 'vitest'
import { isAnalyticsHost, sanitizePayload } from './analytics'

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

  it('groups a station page by kind, so no station is identified', () => {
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
