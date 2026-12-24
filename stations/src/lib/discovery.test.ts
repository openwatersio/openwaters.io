import { describe, expect, it } from 'vitest'
import { findStations } from './discovery'
import type { IndexedStation } from './station-index'

const station = (name: string, kind: 'tide' | 'current', lat: number, predictions = true): IndexedStation => ({ id: name, name, kind, latitude: lat, longitude: 0, predictions, path: `/${kind}/${name}/`, attribution: 0 })
const stations = [station('Far tide', 'tide', 1.5), station('Near tide', 'tide', 1), station('Near current', 'current', 1), station('CHS', 'current', 0.5, false)]

describe('finding stations', () => {
  it('sorts each kind by distance and keeps unavailable predictions labelled', () => {
    const found = findStations(stations, { latitude: 0, longitude: 0 }, '')
    expect(found.tide.map(x => x.station.name)).toEqual(['Near tide', 'Far tide'])
    expect(found.current.map(x => x.station.name)).toEqual(['CHS', 'Near current'])
    expect(found.current[0].station.predictions).toBe(false)
  })
  it('keeps every matching station available to the finder', () => {
    const matches = Array.from({ length: 8 }, (_, i) => station(`Port Sulphur ${i}`, 'tide', i))
    expect(findStations(matches, undefined, 'port sulphur').tide).toHaveLength(8)
  })
  it('does not call a station thousands of miles away nearby', () => {
    const distant = [station('Distant current', 'current', 30)]
    expect(findStations(distant, { latitude: 0, longitude: 0 }, '').current).toEqual([])
  })
  it('searches station names without requiring a location', () => {
    const found = findStations(stations, undefined, 'near')
    expect(found.tide[0].station.name).toBe('Near tide')
    expect(found.current[0].station.name).toBe('Near current')
    expect(findStations(stations, undefined, 'missing').tide).toEqual([])
    const seattle = { ...station('Seattle', 'tide', 0), path: '/tides/us/wa/seattle/' }
    expect(findStations([seattle], undefined, 'us').tide).toEqual([])
  })
})

it('finds the localized region after direct name matches', () => {
  const roscoff = { ...station('Roscoff', 'tide', 0), id: 'ticon/roscoff-54-fra-refmar' }
  const direct = station('Sud Bretagne', 'tide', 0)
  expect(findStations([roscoff, direct], undefined, 'bretagne', 'fr').tide.map(r => r.station)).toEqual([direct, roscoff])
  expect(findStations([roscoff], undefined, 'Brittany').tide).toHaveLength(1)
  expect(findStations([roscoff], undefined, 'Bretagne').tide).toHaveLength(0)
})

it('accepts plain and decomposed spellings of a regional name', () => {
  const cadiz = { ...station('Cadiz', 'tide', 0), id: 'ticon/cadiz-cadi-esp-ieo' }
  for (const query of ['andalucia', 'Andalucía'.normalize('NFD')]) {
    expect(findStations([cadiz], undefined, query, 'es').tide).toHaveLength(1)
  }
})
