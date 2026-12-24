import { administrativeName } from '#/lib/administrative'
import { APP_BASE, type Lang, splitLocalPath } from './site'
import { validPosition } from './position'
import type { IndexedStation, StationIndex } from './station-index'

export async function loadStationIndex(): Promise<StationIndex> {
  const response = await fetch(`${APP_BASE}stations.json`)
  if (!response.ok) throw new Error('Station index unavailable')
  const data: StationIndex = await response.json()
  validateStationIndex(data)
  // Names can coincide even at exactly the same coordinates, as at Sawyer Key.
  const label = (s: IndexedStation) => [s.kind, s.path.split('/').slice(3, -2).join('/'), s.name].join(':')
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const s of data.stations) {
    const key = label(s)
    if (seen.has(key)) repeated.add(key)
    seen.add(key)
  }
  return { ...data, stations: data.stations.map(s => repeated.has(label(s)) ? { ...s, name: `${s.name} (${s.id})` } : s) }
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

export const fold = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function findPlaces(index: StationIndex, lang: Lang, query: string) {
  const term = fold(query.trim())
  if (!term || !index.directoryAttribution) return []
  return Object.entries(index.directories ?? {})
    .filter(([path, title]) => splitLocalPath(path)?.lang === lang && typeof title === 'string' && fold(title).includes(term))
    .map(([path, title]) => ({ path, title, kind: path.startsWith('/tides/') ? 'Tides' : 'Currents' }))
    .sort((a, b) => fold(a.title).indexOf(term) - fold(b.title).indexOf(term) || a.title.localeCompare(b.title))
}

/** Where a station is, as the short label its path gives: `/tides/en/ca/bc/victoria/` is "CA / BC". */
export function placeOf(station: IndexedStation, lang: Lang = 'en') {
  const place = station.path.split('/').slice(3, -2).join(' / ').toUpperCase()
  return [administrativeName(station, lang), place].filter(Boolean).join(', ')
}

export function validateStationIndex(data: StationIndex) {
  if (!Array.isArray(data?.stations) || !Array.isArray(data.attributions)) throw new Error('Invalid station index')
  for (const s of data.stations) {
    if (!s || !validPosition(s) || !s.name || typeof s.name !== 'string' || !s.id ||
      !['tide', 'current'].includes(s.kind) || typeof s.path !== 'string' ||
      !s.path.startsWith(`/${s.kind}s/en/`) || typeof s.predictions !== 'boolean' ||
      !Number.isInteger(s.attribution) || typeof data.attributions[s.attribution] !== 'string') {
      throw new Error(`Invalid station: ${s?.id}`)
    }
  }
  if (!data.stations.some(s => s.kind === 'tide') || !data.stations.some(s => s.kind === 'current')) {
    throw new Error('Incomplete station index')
  }
  if (data.directoryAttribution !== undefined && typeof data.directoryAttribution !== 'string') throw new Error('Invalid location credits')
  if (data.directories !== undefined && (!data.directories || typeof data.directories !== 'object' ||
    Object.values(data.directories).some(title => typeof title !== 'string' || !title.trim()))) {
    throw new Error('Invalid directory index')
  }
}
