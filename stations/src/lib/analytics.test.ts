import { describe, expect, it } from 'vitest'
import { handoff, isAnalyticsHost, sanitizePayload } from './analytics'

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

describe('the App Store handoff', () => {
  const store = 'https://apps.apple.com/app/slackwater-tides-current/id6813654837'
  const props = { resource: 'slackwater-app-store', action: 'download' }
  const click = (p: unknown, u = 'https://openwaters.io/tides/en/ca/bc/victoria-1234/?key=secret') =>
    sanitizePayload({ n: 'resource_handoff', u, p, extra: 1 }, pages)

  it('labels the tagged App Store link with the same fixed labels as the website', () => {
    expect(handoff(`${store}?pt=128699520&ct=openwaters-tides`)).toEqual({ name: 'resource_handoff', props })
    expect(handoff(store)).toEqual({ name: 'resource_handoff', props })
  })

  it('leaves other links alone, including the review sheet', () => {
    expect(handoff('https://apps.apple.com/app/id6813654837?action=write-review')).toBeNull()
    expect(handoff(`${store}/?action=write-review`)).toBeNull()
    expect(handoff(`${store}?action=write-review`)).toBeNull()
    expect(handoff('https://testflight.apple.com/join/5gwh791N')).toBeNull()
    expect(handoff('https://openwaters.io/tides/en/')).toBeNull()
    expect(handoff('http://apps.apple.com/app/slackwater-tides-current/id6813654837')).toBeNull()
    expect(handoff('https://user:pw@apps.apple.com/app/slackwater-tides-current/id6813654837')).toBeNull()
    expect(handoff('not a url at all')).toBeNull()
  })

  it('sends the fixed labels with the grouped page, never the station', () => {
    expect(click(props)).toEqual({
      n: 'resource_handoff',
      v: 36,
      d: 'openwaters.io',
      u: 'https://openwaters.io/tides/en/_redacted/',
      r: null,
      p: props,
    })
  })

  it('groups a directory page by kind too, so the click carries no region', () => {
    for (const u of ['https://openwaters.io/tides/en/ca/bc/', 'https://openwaters.io/tides/en/', 'https://openwaters.io/currents/en/us/wa/']) {
      expect(click(props, u)?.u).toBe(`https://openwaters.io/${u.includes('/currents/') ? 'currents' : 'tides'}/en/_redacted/`)
    }
    expect(click(props, 'https://openwaters.io/other/')?.u).toBe('https://openwaters.io/404/')
    expect(sanitizePayload({ n: 'resource_handoff', u: 'https://openwaters.io/tides/en/ca/bc/', r: 'https://openwaters.io/currents/en/us/wa/', p: props }, pages)?.r).toBe(
      'https://openwaters.io/currents/en/_redacted/',
    )
  })

  it('drops any other property or destination from the event', () => {
    expect(click({ ...props, place: 'Victoria', lat: '48.4', url: 'https://evil.example/' })?.p).toEqual(props)
    expect(click({ resource: 'aiscast-project', action: 'project' })).toBeNull()
    expect(click({ resource: 'slackwater-app-store', action: 'secret' })).toBeNull()
    expect(click(undefined)).toBeNull()
    expect(click(props, 'https://example.com/tides/en/')).toBeNull()
  })
})
