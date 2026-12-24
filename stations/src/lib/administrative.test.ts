import { usesReviewedRegions } from './region-scope'
import { expect, it } from 'vitest'
import { loadCatalogue } from './catalogue'
import { administrativeName } from './administrative'
import { pageTitle } from './copy'
import { stationJsonLd } from './json-ld'
import regions from './regions.json'

const stations = loadCatalogue()
it('only distributes reviewed labels for stations the site publishes', () => {
  const eligible = stations.filter(s => usesReviewedRegions(s.path))
  const keys = Object.values(regions).flatMap(group => group.stations)
  expect(keys.length).toBeGreaterThan(0)
  expect(keys.sort()).toEqual(eligible.filter(s =>
    s.id !== 'ticon/monaco_fontvieille-22-fra-refmar' &&
    !(s.id === 'ticon/tubuai-113-fra-refmar' && s.latitude === s.longitude)
  ).map(s => s.kind + '/' + s.id).sort())
})

it('uses the reviewed jurisdiction even where nearby towns disagree', () => {
  const scharhorn = stations.find(s => s.id === 'ticon/scharhrn-9510060-deu-wsv')!
  expect(administrativeName(scharhorn, 'de')).toBe('Hamburg')
  const monaco = stations.find(s => s.id === 'ticon/monaco_fontvieille-22-fra-refmar')!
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
