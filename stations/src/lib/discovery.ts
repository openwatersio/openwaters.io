import { fold } from './finder'
import { administrativeName } from '#/lib/administrative'
import type { Lang } from './site'
import { distanceNm, type Positioned } from './nearby'
import type { IndexedStation } from './station-index'

export function findStations(stations: IndexedStation[], location: Positioned | undefined, query: string, lang: Lang = 'en') {
  const term = query.trim().toLocaleLowerCase()
  const regionalTerm = fold(term)
  const direct = new Set<IndexedStation>()
  const results = stations.filter(s => {
    if (!term || s.name.toLocaleLowerCase().includes(term) || s.path.split('/').filter(Boolean).at(-1)?.toLocaleLowerCase().includes(term)) {
      if (term) direct.add(s)
      return true
    }
    const region = administrativeName(s, lang)
    return region && regionalTerm && fold(region).includes(regionalTerm)
  })
    .map((station) => ({ station, distance: location ? distanceNm(location, station) : undefined }))
    .filter((result) => !location || result.distance! <= 100)
  if (location) results.sort((a, b) => a.distance! - b.distance!)
  else results.sort((a, b) => Number(direct.has(b.station)) - Number(direct.has(a.station)) || a.station.name.localeCompare(b.station.name))
  return { tide: results.filter((r) => r.station.kind === 'tide'), current: results.filter((r) => r.station.kind === 'current') }
}
