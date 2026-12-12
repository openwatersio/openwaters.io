import { distanceNm, type Positioned } from './nearby'
import type { IndexedStation } from './station-index'

export function findStations(stations: IndexedStation[], location: Positioned | undefined, query: string) {
  const term = query.trim().toLocaleLowerCase()
  const results = stations.filter((s) => !term || s.name.toLocaleLowerCase().includes(term) || (s.path.split('/').filter(Boolean).at(-1)?.toLocaleLowerCase().includes(term) ?? false))
    .map((station) => ({ station, distance: location ? distanceNm(location, station) : undefined }))
    .filter((result) => !location || result.distance! <= 100)
  if (location) results.sort((a, b) => a.distance! - b.distance!)
  else results.sort((a, b) => a.station.name.localeCompare(b.station.name))
  return { tide: results.filter((r) => r.station.kind === 'tide'), current: results.filter((r) => r.station.kind === 'current') }
}
