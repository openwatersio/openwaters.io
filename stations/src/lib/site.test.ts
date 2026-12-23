import { describe, expect, it } from 'vitest'
import { isLang, localizeLinks, localPath, pageUrl, splitLocalPath } from './site'

describe('localPath', () => {
  it('puts the language after the kind', () => {
    expect(localPath('en', '/tides/ca/bc/victoria/')).toBe('/tides/en/ca/bc/victoria/')
    expect(localPath('en', '/currents/us/wa/deception-pass-narrows/')).toBe('/currents/en/us/wa/deception-pass-narrows/')
  })
  it('handles the kind root and a country-only station', () => {
    expect(localPath('en', '/tides/')).toBe('/tides/en/')
    expect(localPath('en', '/tides/jp/kushiro/')).toBe('/tides/en/jp/kushiro/')
  })
  it('keeps a shared moment after the station', () => {
    expect(localPath('en', '/tides/ca/bc/victoria/2026-09-27T10:00-04:00')).toBe('/tides/en/ca/bc/victoria/2026-09-27T10:00-04:00')
  })
  it('rejects a path that is not a tide or current path', () => {
    expect(() => localPath('en', '/pricing/')).toThrow()
  })
})

describe('splitLocalPath', () => {
  it('reverses localPath', () => {
    expect(splitLocalPath('/tides/en/jp/kushiro/')).toEqual({ lang: 'en', path: '/tides/jp/kushiro/' })
    expect(splitLocalPath('/currents/en/')).toEqual({ lang: 'en', path: '/currents/' })
  })
  it('refuses unpublished languages, other cases and other sections', () => {
    expect(splitLocalPath('/tides/fr/ca/qc/rimouski/')).toEqual({ lang: 'fr', path: '/tides/ca/qc/rimouski/' })
    expect(splitLocalPath('/tides/it/ca/qc/rimouski/')).toBeUndefined()
    expect(splitLocalPath('/tides/EN/ca/bc/victoria/')).toBeUndefined()
    expect(splitLocalPath('/tides/harmonics/')).toBeUndefined()
    expect(splitLocalPath('/tides/ca/bc/victoria/')).toBeUndefined()
    expect(splitLocalPath('/ais/en/')).toBeUndefined()
  })
})

it('isLang is exact', () => {
  expect(isLang('en')).toBe(true)
  expect(isLang('En')).toBe(false)
  expect(isLang('ca')).toBe(false)
})

it('pageUrl is always on openwaters.io', () => {
  expect(pageUrl('en', '/tides/ca/bc/victoria/')).toBe('https://openwaters.io/tides/en/ca/bc/victoria/')
})

describe('localizeLinks', () => {
  it('moves links to station pages into the language folder and leaves the rest', () => {
    const html = '<a href="/currents/ca/bc/gabriola-passage/">G</a> <a href="https://example.com/tides/x/">x</a> <a href="/learn/">l</a>'
    expect(localizeLinks('en', html)).toBe('<a href="/currents/en/ca/bc/gabriola-passage/">G</a> <a href="https://example.com/tides/x/">x</a> <a href="/learn/">l</a>')
  })
})
