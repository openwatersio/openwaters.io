import { useEffect, useRef, useState } from 'react'
import { findStations } from '#/lib/discovery'
import type { Positioned } from '#/lib/nearby'
import { APP_BASE, DEFAULT_LANG, localPath, splitLocalPath, type Lang } from '#/lib/site'
import type { IndexedStation, StationIndex } from '#/lib/station-index'

/** Where a station is, as the short label its path gives: `/tides/en/ca/bc/victoria/` is "CA / BC". */
const placeOf = (station: IndexedStation) => station.path.split('/').slice(3, -2).join(' / ').toUpperCase()

/**
 * The station search in the breadcrumb row: one bar, prefilled with where the
 * page is, with results dropping down beneath it.
 *
 * `initial` is the station's name on a station page, the place's name on a
 * listing and empty on a kind's index. It is not searched for until the reader
 * changes it, so focusing the bar does not open a list of the page they are on.
 * Location is read in the browser and never sent anywhere.
 */
export function SearchBar({ lang = DEFAULT_LANG, initial }: { lang?: Lang; initial: string }) {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const [index, setIndex] = useState<StationIndex>()
  const [value, setValue] = useState(initial)
  const [location, setLocation] = useState<Positioned>()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [locationError, setLocationError] = useState('')
  const locationRequest = useRef(0)
  const labelled = useRef<Positioned>(undefined)
  const wrapper = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (event: MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [open])

  async function load() {
    if (index || loading) return
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${APP_BASE}stations.json`)
      if (!response.ok) throw new Error()
      const data: StationIndex = await response.json()
      if (!Array.isArray(data.stations) || !Array.isArray(data.attributions)) throw new Error()
      setIndex(data)
    } catch { setError('Station search is unavailable. Please try again.') }
    finally { setLoading(false) }
  }

  function locate() {
    locationRequest.current++
    const request = locationRequest.current
    setLocation(undefined)
    setLocationError('')
    setOpen(true)
    void load()
    if (!navigator.geolocation) { setLocationError('Location is unavailable. Search by station name instead.'); return }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return
        labelled.current = undefined
        setLocation({ latitude: coords.latitude, longitude: coords.longitude })
      },
      () => { if (request === locationRequest.current) setLocationError('Could not find your location. Search by station name instead.') },
      { timeout: 10000, maximumAge: 300000 },
    )
  }

  const searching = Boolean(location) || (value.trim() !== '' && value !== initial)
  const results = index && searching ? findStations(index.stations, location, location ? '' : value) : undefined

  // Name the bar for where the reader is: the nearest station's place.
  useEffect(() => {
    if (!location || !results || labelled.current === location) return
    labelled.current = location
    const nearest = [...results.tide, ...results.current].sort((a, b) => a.distance! - b.distance!)[0]
    setValue(nearest ? placeOf(nearest.station) : '')
  })

  const href = (station: IndexedStation) => localPath(lang, splitLocalPath(station.path)?.path ?? station.path)

  return (
    <div ref={wrapper} role="search" className="relative w-full sm:w-80 print:hidden">
      {!ready && (
        <p className="text-sm text-sw-steel">
          Browse <a className="underline" href={localPath(lang, '/tides/')}>all tides</a> or{' '}
          <a className="underline" href={localPath(lang, '/currents/')}>all currents</a>.
        </p>
      )}
      {ready && (
        <>
          <label htmlFor="station-search" className="sr-only">Search stations</label>
          <div className="flex items-center rounded-full border border-sw-steel/40 bg-sw-navy-deep focus-within:border-sw-foam">
            <input
              id="station-search"
              type="search"
              autoComplete="off"
              value={value}
              placeholder="Search stations"
              onFocus={(event) => { event.target.select(); setOpen(true); void load() }}
              onChange={(event) => {
                locationRequest.current++
                setLocation(undefined)
                setLocationError('')
                setValue(event.target.value)
                setOpen(true)
                void load()
              }}
              onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}
              className="min-w-0 flex-1 bg-transparent py-1.5 pl-4 text-sm text-sw-paper placeholder:text-sw-steel focus:outline-none"
            />
            <button type="button" onClick={locate} className="m-1 shrink-0 rounded-full bg-sw-leaf px-3 py-0.5 text-xs font-medium text-sw-navy-deep">
              Use my location
            </button>
          </div>
          {open && (loading || error || locationError || results) && (
            <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-xl border border-sw-steel/30 bg-sw-navy-deep p-4 shadow-xl sm:left-auto sm:w-[28rem]">
              {loading && <p role="status" className="text-sm text-sw-steel">Loading stations…</p>}
              {locationError && <p role="status" className="text-sm text-sw-foam">{locationError}</p>}
              {error && <p role="status" className="text-sm text-sw-foam">{error}</p>}
              {results && index && (
                <div className="space-y-4">
                  {(['tide', 'current'] as const).map((kind) => (
                    <StationResults
                      key={`${kind}:${value}:${location?.latitude ?? ''}:${location?.longitude ?? ''}`}
                      title={kind === 'tide' ? 'Tide stations' : 'Current stations'}
                      rows={results[kind]}
                                      location={Boolean(location)}
                      href={href}
                    />
                  ))}
                  {[...new Set([...results.tide, ...results.current].map((r) => index.attributions[r.station.attribution]))].map((notice) => (
                    <p key={notice} className="text-xs text-sw-steel">{notice}</p>
                  ))}
                  <p className="text-xs text-sw-steel">Station pages open at the current time. The nearest current station may not describe your crossing.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function StationResults({ title, rows, location, href }: {
  title: string
  rows: { station: IndexedStation; distance?: number }[]
  location: boolean
  href: (station: IndexedStation) => string
}) {
  const [shown, setShown] = useState(5)
  return (
    <div>
      <h3 className="text-sm font-semibold text-sw-paper">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-1 text-sm text-sw-steel">{location ? 'No stations found within 100 nautical miles. Search by name to look elsewhere.' : 'No stations found.'}</p>
      ) : (
        <>
          <ul className="mt-1 space-y-1.5">
            {rows.slice(0, shown).map(({ station, distance }) => (
              <li key={station.path} className="text-sm text-sw-steel">
                <a className="text-sw-paper underline underline-offset-4" href={href(station)}>{station.name}</a>{' '}
                <span>({placeOf(station)})</span>
                {distance !== undefined && <> · {distance.toFixed(1)} nm</>}
                {!station.predictions && <> · predictions may not be available</>}
              </li>
            ))}
          </ul>
          {shown < rows.length && (
            <button type="button" onClick={() => setShown(shown + 5)} className="mt-2 text-sm text-sw-paper underline underline-offset-4">
              Show more stations
            </button>
          )}
        </>
      )}
    </div>
  )
}
