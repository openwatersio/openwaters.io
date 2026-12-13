import { describe, expect, it } from 'vitest'
import { localPath, type Lang } from './site'

const { languageRedirect, pickLang } = await import('./negotiate')

const both = ['en', 'fr'] as unknown as readonly Lang[]

describe('pickLang', () => {
  it('prefers the saved choice, then the browser, then English', () => {
    expect(pickLang(both, 'fr-CA,fr;q=0.9,en;q=0.8', null)).toBe('fr')
    expect(pickLang(both, 'fr-CA,fr;q=0.9', 'ow-lang=en')).toBe('en')
    expect(pickLang(both, 'ja,de;q=0.5', null)).toBe('en')
    expect(pickLang(both, null, null)).toBe('en')
    expect(pickLang(both, 'en;q=0.1,fr;q=0.9', null)).toBe('fr')
  })

  it('finds the saved choice among other cookies', () => {
    expect(pickLang(both, null, 'a=b; ow-lang=fr; c=d')).toBe('fr')
  })

  it('ignores a saved choice the page is not published in, and a malformed header', () => {
    expect(pickLang(['en'], 'fr', 'ow-lang=fr')).toBe('en')
    expect(pickLang(both, ';;q=,,', 'ow-lang=<script>')).toBe('en')
  })
})

const go = (path: string, headers = {}) => languageRedirect(new Request(`https://openwaters.io${path}`, { headers }))

describe('languageRedirect', () => {
  it('sends a language-less station path to its page', async () => {
    const r = (await go('/tides/ca/bc/victoria/'))!
    expect(r.status).toBe(302)
    expect(r.headers.get('location')).toBe('/tides/en/ca/bc/victoria/')
    expect(r.headers.get('vary')).toContain('Accept-Language')
    expect(r.headers.get('vary')).toContain('Cookie')
    expect(r.headers.get('cache-control')).toBe('private, no-store')
  })

  it('resolves a flat slug, a missing trailing slash, a place and a kind root in one hop', async () => {
    expect((await go('/tides/victoria/'))!.headers.get('location')).toBe('/tides/en/ca/bc/victoria/')
    expect((await go('/tides/ca/bc/victoria'))!.headers.get('location')).toBe('/tides/en/ca/bc/victoria/')
    expect((await go('/tides/ca/bc/'))!.headers.get('location')).toBe('/tides/en/ca/bc/')
    expect((await go('/tides/'))!.headers.get('location')).toBe('/tides/en/')
    expect((await go('/tides'))!.headers.get('location')).toBe('/tides/en/')
    expect((await go('/currents/'))!.headers.get('location')).toBe('/currents/en/')
    expect((await go('/currents'))!.headers.get('location')).toBe('/currents/en/')
  })

  it('keeps a shared moment and the query string', async () => {
    expect((await go('/tides/ca/bc/victoria/2026-09-27T10:00-04:00?utm_source=x'))!.headers.get('location')).toBe(
      '/tides/en/ca/bc/victoria/2026-09-27T10:00-04:00?utm_source=x',
    )
  })

  it("picks the reader's language when the station has it", async () => {
    const r = await languageRedirect(
      new Request('https://openwaters.io/tides/ca/qc/rimouski/', { headers: { 'accept-language': 'fr-CA' } }),
      () => both,
    )
    expect(r!.headers.get('location')).toBe(localPath('fr' as Lang, '/tides/ca/qc/rimouski/'))
  })

  it('accepts a trailing slash after a shared moment', async () => {
    expect((await go('/tides/ca/bc/victoria/2026-09-27T10:00-04:00/'))!.headers.get('location')).toBe(
      '/tides/en/ca/bc/victoria/2026-09-27T10:00-04:00',
    )
  })

  it('drops a moment when the target is a place', async () => {
    const r = (await go('/tides/ca/bc/2026-09-27T10:00-04:00'))!
    expect(r.headers.get('location')).toBe('/tides/en/ca/bc/')
  })

  it('is not found for water the catalogue does not have', async () => {
    expect((await go('/tides/zz/nowhere/'))!.status).toBe(404)
  })

  it('leaves a path that names a language alone', async () => {
    expect(await go('/tides/en/ca/bc/victoria/')).toBeUndefined()
    expect(await go('/tides/_app/stations.json')).toBeUndefined()
  })

  it('adds the trailing slash to a kind root that names a language', async () => {
    const r = (await go('/tides/en?x=1'))!
    expect(r.headers.get('location')).toBe('/tides/en/?x=1')
    expect((await go('/currents/en/'))).toBeUndefined()
  })
})
