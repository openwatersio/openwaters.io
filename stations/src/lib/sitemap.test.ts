import { describe, expect, it } from 'vitest'
import { buildSitemaps, sitemapIndex } from './sitemap'
import { loadCatalogue } from './catalogue'
import { kindRoot, placeTree } from './places'
import { LANGS, languagesFor, ORIGIN } from './site'

describe('buildSitemaps', () => {
  const catalogue = loadCatalogue()
  const maps = buildSitemaps('en', catalogue, ['/tides/', '/tides/us/wa/', '/currents/'], (path) =>
    path === '/tides/us/wa/' ? '2026-09-01' : '2026-10-14',
  )

  it('writes one plain urlset per kind under the language folder', () => {
    expect(Object.keys(maps).sort()).toEqual(['currents/en/sitemap.xml', 'tides/en/sitemap.xml'])
    for (const xml of Object.values(maps)) {
      expect(xml).toContain('<urlset')
      expect(xml).not.toContain('<sitemapindex')
    }
  })

  it('lists English pages on openwaters.io, each kind in its own file', () => {
    const tides = maps['tides/en/sitemap.xml']
    expect(tides).toContain('<loc>https://openwaters.io/tides/en/us/wa/seattle/</loc>')
    expect(tides).toContain('<loc>https://openwaters.io/tides/en/us/wa/</loc>')
    expect(tides).toContain('<loc>https://openwaters.io/tides/en/</loc>')
    expect(tides).not.toContain('/currents/')
    expect(tides).not.toContain('slackwater.xyz')
    expect(maps['currents/en/sitemap.xml']).toContain('<loc>https://openwaters.io/currents/en/</loc>')
    expect(maps['currents/en/sitemap.xml']).not.toContain('/tides/')
  })

  it('lists every station exactly once', () => {
    const locs = [...maps['tides/en/sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    expect(new Set(locs).size).toBe(locs.length)
    const stations = catalogue.filter((s) => s.kind === 'tide')
    expect(locs.length).toBe(stations.length + 2)
  })

  it('lists no instant URLs, which canonicalise to the station', () => {
    for (const xml of Object.values(maps)) expect(xml).not.toMatch(/\d{4}-\d{2}-\d{2}T/)
  })

  it('dates every URL with the lastmod it is given', () => {
    expect(maps['tides/en/sitemap.xml']).toContain(
      '<url><loc>https://openwaters.io/tides/en/us/wa/</loc><lastmod>2026-09-01</lastmod><xhtml:link ',
    )
    expect(maps['tides/en/sitemap.xml']).toContain(
      '<url><loc>https://openwaters.io/tides/en/us/wa/seattle/</loc><lastmod>2026-10-14</lastmod><xhtml:link ',
    )
  })
})


it('indexes the website and each shipped station sitemap, never the AIS index', () => {
  const files = LANGS.flatMap(lang => Object.keys(buildSitemaps(lang, [], [], () => '')))
  const locs = [...sitemapIndex(files).matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1])
  expect(locs).toEqual([ORIGIN + '/sitemap.xml', ...LANGS.flatMap(lang =>
    ['tides', 'currents'].map(kind => ORIGIN + '/' + kind + '/' + lang + '/sitemap.xml'))])
})

const preview = ['en', 'de', 'fr', 'es'] as const

it('limits the draft editions to their launch regions', () => {
  for (const [path, expected] of Object.entries({
    'de/': 'de', 'ca/qc/': 'fr', 'ca/nb/': 'fr', 'fr/': 'fr', 'pm/': 'fr', 'gp/': 'fr',
    'pr/': 'es', 'us/pr/': 'es', 'mx/': 'es', 'es/': 'es', 'cl/': 'es',
    'us/fl/': '', 'us/de/': '', 'ca/bc/': '', 'br/': '', 'ca/ns/': '',
  })) {
    expect(languagesFor('/tides/' + path + 'station/', preview)).toEqual(expected ? ['en', expected] : ['en'])
  }
})

it('returns every alternate link across the full catalogue and place tree', () => {
  const stations = loadCatalogue()
  const places = (['tide', 'current'] as const).flatMap(kind =>
    [kindRoot(kind), ...placeTree(stations.filter(s => s.kind === kind)).keys()])
  const pages = new Map<string, Record<string, string>>()
  for (const lang of preview) {
    for (const xml of Object.values(buildSitemaps(lang, stations, places, () => '2026-12-22', preview))) {
      for (const [, url, body] of xml.matchAll(/<url><loc>(.*?)<\/loc>(.*?)<\/url>/g)) {
        const links = Object.fromEntries([...body.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(m => [m[1], m[2]]))
        if (links[lang] !== url || !links.en || pages.has(url)) throw Error(url)
        pages.set(url, links)
      }
    }
  }
  for (const [url, links] of pages) {
    const fallback = links.en.replace(/\/(tides|currents)\/en\/$/, '/$1/')
    if (links['x-default'] !== fallback) throw Error(url)
    for (const [code, target] of Object.entries(links)) {
      if (code !== 'x-default' && JSON.stringify(pages.get(target)) !== JSON.stringify(links)) throw Error(url)
    }
  }
  expect([...pages.keys()].filter(url => url.includes('/en/'))).toHaveLength(stations.length + places.length)
})
