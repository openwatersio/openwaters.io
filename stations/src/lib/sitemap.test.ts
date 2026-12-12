import { describe, expect, it } from 'vitest'
import { buildSitemaps } from './sitemap'
import { loadCatalogue } from './catalogue'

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
      '<url><loc>https://openwaters.io/tides/en/us/wa/</loc><lastmod>2026-09-01</lastmod></url>',
    )
    expect(maps['tides/en/sitemap.xml']).toContain(
      '<url><loc>https://openwaters.io/tides/en/us/wa/seattle/</loc><lastmod>2026-10-14</lastmod></url>',
    )
  })
})
