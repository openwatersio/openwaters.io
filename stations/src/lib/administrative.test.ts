import { administrativeRegion, loadStations } from '@slackwater/database'
import { usesReviewedRegions } from './region-scope'
import { expect, it } from 'vitest'
import { loadCatalogue } from './catalogue'
import { administrativeName } from './administrative'
import { pageTitle } from './copy'
import { stationJsonLd } from './json-ld'
import regions from './regions.json'

const stations = loadCatalogue()
it('only distributes reviewed labels for stations the site publishes', async () => {
  const db = await loadStations()
  for (const [code, { en, local, stations: keys }] of Object.entries(regions)) {
    for (const key of keys) {
      const record = db.byId(key.slice(key.indexOf('/') + 1))!
      expect(record.license?.commercial_use, key).toBe(true)
      expect(administrativeRegion(record), key).toMatchObject({ code, en, local })
    }
  }
  const eligible = stations.filter(s => usesReviewedRegions(s.path))
  const keys = Object.values(regions).flatMap(group => group.stations)
  expect(keys.length).toBeGreaterThan(0)
  expect(keys.sort()).toEqual(eligible.map(s => s.kind + '/' + s.id).sort())
})

it('uses the reviewed jurisdiction even where nearby towns disagree', () => {
  const scharhorn = stations.find(s => s.id === 'ticon/scharhrn-9510060-deu-wsv')!
  expect(administrativeName(scharhorn, 'de')).toBe('Hamburg')
  const monaco = stations.find(s => s.id === 'ticon/monaco_fontvieille-22-fra-refmar')!
  expect(monaco.path).toBe('/tides/mc/monaco-fontvieille/')
  const tubuai = stations.find(s => s.path === '/tides/fr/tubuai/')!
  expect(pageTitle(tubuai)).toContain('French Polynesia, France')
  expect(tubuai.id).toBe('ticon/tubuai-113-fra-refmar')
  expect(administrativeName(tubuai, 'fr')).toBe('Polynésie française')
  expect(administrativeName(monaco, 'fr')).toBeUndefined()
  expect(stationJsonLd(monaco, 'fr', [])[0]).not.toHaveProperty('address.addressRegion')
  const roscoff = stations.find(s => s.path === '/tides/fr/roscoff/')!
  expect(pageTitle(roscoff)).toContain('Brittany, France')
  expect(stationJsonLd(roscoff, 'fr', [])[0]).toHaveProperty('address.addressRegion', 'Bretagne')
  const nice = stations.find(s => s.id === 'ticon/nice-339-fra-refmar')!
  expect(pageTitle(nice)).toMatch(/— France$/)
  const alicante = stations.find(s => s.id === 'ticon/alicante_i-ali-esp-da_mm')!
  expect(administrativeName(alicante, 'en')).toBe('Valencian Community')
})
