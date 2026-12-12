import { describe, expect, it } from 'vitest'
import { articleJsonLd, collectionJsonLd, datasetJsonLd, LISTED, ORGANIZATION, placeJsonLd, stationJsonLd } from './json-ld'
import type { Station } from './station'

const base = {
  id: 'x', slug: 'deception-pass', path: '/currents/us/wa/deception-pass/', name: 'Deception Pass (Narrows)',
  latitude: 48.4, longitude: -122.64, timezone: 'America/Los_Angeles',
  source: 'bundled' as const, constituents: [],
}
const CURRENT: Station = { ...base, kind: 'current' }
const TIDE: Station = { ...base, kind: 'tide', slug: 'seattle', path: '/tides/us/wa/seattle/', name: 'Seattle' }

const URL = 'https://openwaters.io/currents/en/us/wa/deception-pass/'
const TRAIL = [
  { href: '/currents/', label: 'Current stations' },
  { href: '/currents/us/', label: 'United States' },
  { href: '/currents/us/wa/', label: 'Washington' },
]

describe('stationJsonLd', () => {
  it('describes the Place with its coordinates', () => {
    const [place] = stationJsonLd(CURRENT, 'en', TRAIL) as Record<string, any>[]
    expect(place['@type']).toBe('Place')
    expect(place['@context']).toBe('https://schema.org')
    expect(place.name).toBe(CURRENT.name)
    expect(place.url).toBe(URL)
    expect(place.geo).toEqual({ '@type': 'GeoCoordinates', latitude: 48.4, longitude: -122.64 })
  })

  it('omits the address entirely when the station has neither state nor country', () => {
    // An empty PostalAddress is worse than no address: it asserts a place we
    // do not know, and Search Console flags it rather than ignoring it.
    const [place] = stationJsonLd(CURRENT, 'en', TRAIL) as Record<string, any>[]
    expect(place).not.toHaveProperty('address')
  })

  it('carries the country alone when that is all we know', () => {
    const [place] = stationJsonLd({ ...TIDE, country: 'CA' }, 'en', TRAIL) as Record<string, any>[]
    expect(place.address).toEqual({ '@type': 'PostalAddress', addressCountry: 'CA' })
  })

  it('carries both when both are known', () => {
    const [place] = stationJsonLd({ ...TIDE, country: 'US', state: 'WA' }, 'en', TRAIL) as Record<string, any>[]
    expect(place.address).toEqual({ '@type': 'PostalAddress', addressRegion: 'WA', addressCountry: 'US' })
  })

  it('breadcrumbs home, every place above the station, then the station itself', () => {
    const [, crumbs] = stationJsonLd(CURRENT, 'en', TRAIL) as Record<string, any>[]
    expect(crumbs['@type']).toBe('BreadcrumbList')
    expect(crumbs.itemListElement.map((i: any) => [i.position, i.name, i.item])).toEqual([
      [1, 'Open Waters', 'https://openwaters.io/'],
      [2, 'Current stations', 'https://openwaters.io/currents/en/'],
      [3, 'United States', 'https://openwaters.io/currents/en/us/'],
      [4, 'Washington', 'https://openwaters.io/currents/en/us/wa/'],
      [5, CURRENT.name, URL],
    ])
  })
})

describe('placeJsonLd', () => {
  const PAGE = 'https://openwaters.io/currents/en/us/wa/'
  const links = Array.from({ length: LISTED + 5 }, (_, i) => ({ href: `/currents/us/wa/s${i}/`, name: `Station ${i}` }))
  const [collection, crumbs] = placeJsonLd(
    { title: 'Washington, United States', name: 'Washington', crumbs: TRAIL.slice(0, 2), links },
    'en',
    '/currents/us/wa/',
  ) as Record<string, any>[]

  it('lists what the page links to, counting all of it while listing the first hundred', () => {
    expect(collection['@type']).toBe('CollectionPage')
    expect(collection.name).toBe('Washington, United States')
    expect(collection.mainEntity['@type']).toBe('ItemList')
    expect(collection.mainEntity.numberOfItems).toBe(LISTED + 5)
    expect(collection.mainEntity.itemListElement).toHaveLength(LISTED)
    expect(collection.mainEntity.itemListElement[0]).toEqual({
      '@type': 'ListItem',
      position: 1,
      name: 'Station 0',
      item: 'https://openwaters.io/currents/en/us/wa/s0/',
    })
  })

  it('breadcrumbs home, the pages above, then the page by the name its stations know it by', () => {
    expect(crumbs.itemListElement.map((i: any) => [i.position, i.name, i.item])).toEqual([
      [1, 'Open Waters', 'https://openwaters.io/'],
      [2, 'Current stations', 'https://openwaters.io/currents/en/'],
      [3, 'United States', 'https://openwaters.io/currents/en/us/'],
      [4, 'Washington', PAGE],
    ])
  })
})

describe('articleJsonLd', () => {
  const URL = 'https://slackwater.xyz/accuracy/'
  const article = articleJsonLd({ headline: 'How we check predictions', description: 'd', url: URL, dateModified: '2026-07-18' })

  it('names the Organization as author and publisher', () => {
    expect(article.publisher).toEqual(ORGANIZATION)
    expect(article.author).toEqual(ORGANIZATION)
  })

  it('carries the date it is given and the default image', () => {
    expect(article).toMatchObject({
      '@type': 'Article',
      headline: 'How we check predictions',
      url: URL,
      mainEntityOfPage: URL,
      dateModified: '2026-07-18T12:00:00Z',
      image: 'https://slackwater.xyz/og.png',
    })
  })

  it('leaves out what it is not given rather than asserting it', () => {
    const json = JSON.parse(JSON.stringify(article))
    expect(json).not.toHaveProperty('datePublished')
    expect(json).not.toHaveProperty('about')
  })

  it('never marks up a rating or review', () => {
    expect(JSON.stringify(article)).not.toMatch(/Rating|Review/)
  })
})

describe('collectionJsonLd', () => {
  it('lists links without a breadcrumb trail', () => {
    const page = collectionJsonLd('Tide stations', 'https://openwaters.io/tides/en/', [{ href: '/tides/en/us/', name: 'United States' }])
    expect(page['@type']).toBe('CollectionPage')
    expect((page.mainEntity as any).itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'United States', item: 'https://openwaters.io/tides/en/us/' },
    ])
  })
})

describe('datasetJsonLd', () => {
  it('describes the download, its date and where its license lives', () => {
    const d = datasetJsonLd({
      name: 'n',
      description: 'd',
      url: 'https://slackwater.xyz/opencpn/',
      download: 'https://example.test/slackwater-20261009.tcd',
      dateModified: '2026-10-09',
    })
    expect(d).toMatchObject({
      '@type': 'Dataset',
      dateModified: '2026-10-09T12:00:00Z',
      license: 'https://github.com/openwatersio/slackwater-database#license',
      publisher: ORGANIZATION,
      distribution: {
        '@type': 'DataDownload',
        encodingFormat: 'XTide TCD',
        contentUrl: 'https://example.test/slackwater-20261009.tcd',
      },
    })
  })
})
