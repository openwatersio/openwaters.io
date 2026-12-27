import { afterEach, describe, expect, it, vi } from 'vitest'
import { proxyAnalytics } from './analytics-proxy'

const pages = ['/tides/en/']
afterEach(() => vi.restoreAllMocks())

describe('the first-party analytics routes', () => {
  it('serves the Open Waters tracker with the website\'s script', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('tracker'))
    const response = await proxyAnalytics(new Request('https://openwaters.io/tides/_app/js/script'), pages)
    expect(await response?.text()).toBe('tracker')
    expect(fetch.mock.calls[0][0]).toBe('https://plausible.io/js/pa-CnBZo6s5P3gQNuI-h-gdb.js')
  })

  it('forwards a sanitized event with an allowlist of headers', async () => {
    let forwarded: Request | undefined
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (r) => {
      forwarded = r as Request
      return new Response('{}', { status: 202, headers: { 'set-cookie': 'a=b' } })
    })
    const response = await proxyAnalytics(
      new Request('https://openwaters.io/tides/_app/api/event?key=secret', {
        method: 'POST',
        headers: {
          authorization: 'Bearer secret',
          cookie: 'session=secret',
          referer: 'https://openwaters.io/tides/en/?key=secret',
          'x-custom': 'leak',
          'x-real-ip': '203.0.113.88',
          'cf-connecting-ip': '192.0.2.1',
          'content-type': 'text/plain',
          'user-agent': 'Example browser',
        },
        body: '{"n":"pageview","d":"openwaters.io","u":"https://openwaters.io/tides/en/?key=secret","props":{"x":"y"}}',
      }),
      pages,
    )
    expect(forwarded?.url).toBe('https://plausible.io/api/event')
    expect(await forwarded?.json()).toEqual({ n: 'pageview', v: 36, d: 'openwaters.io', u: 'https://openwaters.io/tides/en/', r: null })
    expect(forwarded?.headers.get('x-forwarded-for')).toBe('192.0.2.1')
    expect(forwarded?.headers.get('user-agent')).toBe('Example browser')
    for (const h of ['authorization', 'cookie', 'referer', 'x-custom', 'x-real-ip']) expect(forwarded?.headers.has(h)).toBe(false)
    expect(response?.status).toBe(202)
    expect(response?.headers.has('set-cookie')).toBe(false)
  })

  it('accepts events only from openwaters.io hosts, only POST, and only the property', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'))
    const post = (url: string, body: string) => proxyAnalytics(new Request(url, { method: 'POST', headers: { 'content-type': 'text/plain' }, body }), pages)
    const ok = '{"n":"pageview","d":"openwaters.io","u":"https://openwaters.io/tides/en/"}'
    expect((await post('https://pr-1-openwaters-stations.x.workers.dev/tides/_app/api/event', ok))?.status).toBe(404)
    expect((await post('https://openwaters.io/tides/_app/api/event', ok.replace('"openwaters.io","u"', '"other.example","u"')))?.status).toBe(400)
    expect((await post('https://openwaters.io/tides/_app/api/event', 'x'.repeat(9000)))?.status).toBe(413)
    expect((await proxyAnalytics(new Request('https://openwaters.io/tides/_app/api/event'), pages))?.status).toBe(405)
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each(['pageview', 'engagement'])('verifies station %s paths against the published list', async (n) => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'))
    const path = '/tides/en/ca/bc/victoria/'
    for (const suffix of ['', 'secret/']) {
      await proxyAnalytics(new Request('https://openwaters.io/tides/_app/api/event', {
        method: 'POST',
        body: JSON.stringify({ n, d: 'openwaters.io', u: 'https://openwaters.io' + path + suffix + '?key=secret', e: 500, sd: 10 }),
      }), [...pages, path])
      const request = fetch.mock.lastCall![0] as Request
      expect((await request.json() as { u: string }).u).toBe('https://openwaters.io' + (suffix ? '/tides/en/_redacted/' : path))
    }
  })

  it('leaves other routes alone', () => {
    expect(proxyAnalytics(new Request('https://openwaters.io/tides/en/'), pages)).toBeUndefined()
  })
})
