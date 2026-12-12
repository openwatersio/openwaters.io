import { afterEach, describe, expect, it, vi } from 'vitest'
import { beforeStart } from './entry'

afterEach(() => vi.restoreAllMocks())

describe('beforeStart', () => {
  it('marks the analytics proxy noindex', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('tracker'))
    const r = await beforeStart(new Request('https://openwaters.io/tides/_app/js/script'), [])
    expect(await r!.text()).toBe('tracker')
    expect(r!.headers.get('x-robots-tag')).toBe('noindex')
  })

  it('redirects a language-less address, noindex included', async () => {
    const r = await beforeStart(new Request('https://openwaters.io/tides/ca/bc/victoria/'), [])
    expect(r!.status).toBe(302)
    expect(r!.headers.get('location')).toBe('/tides/en/ca/bc/victoria/')
    expect(r!.headers.get('x-robots-tag')).toBe('noindex')
  })

  it('leaves pages and assets to Start', async () => {
    for (const path of ['/tides/en/ca/bc/victoria/', '/tides/_app/stations.json', '/currents/en/'])
      expect(await beforeStart(new Request(`https://openwaters.io${path}`), [])).toBeUndefined()
  })
})
