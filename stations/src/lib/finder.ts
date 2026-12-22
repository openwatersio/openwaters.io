import { APP_BASE, type Lang, splitLocalPath } from './site'
import type { StationIndex } from './station-index'

export async function loadStationIndex(): Promise<StationIndex> {
  const response = await fetch(`${APP_BASE}stations.json`)
  if (!response.ok) throw new Error('Station index unavailable')
  const data = await response.json()
  if (!Array.isArray(data?.stations) || !Array.isArray(data.attributions)) throw new Error('Invalid station index')
  return data
}

// Search and the map share one download per directory page. A failed request can be retried.
export function createIndexLoader() {
  let pending: Promise<StationIndex> | undefined
  return () => pending ??= loadStationIndex().catch(error => {
    pending = undefined
    throw error
  })
}

// Only link published paths. The shared index currently lists the English edition.
export function mapStations(index: StationIndex, lang: Lang) {
  return index.stations.filter(s => splitLocalPath(s.path)?.lang === lang)
}

const fold = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function findPlaces(index: StationIndex, lang: Lang, query: string) {
  const term = fold(query.trim())
  if (!term || !index.directoryAttribution) return []
  return Object.entries(index.directories ?? {})
    .filter(([path, title]) => splitLocalPath(path)?.lang === lang && fold(title).includes(term))
    .map(([path, title]) => ({ path, title, kind: path.startsWith('/tides/') ? 'Tides' : 'Currents' }))
    .sort((a, b) => fold(a.title).indexOf(term) - fold(b.title).indexOf(term) || a.title.localeCompare(b.title))
}
