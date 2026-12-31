import { words } from '#/lib/words'
import { messages } from '#/lib/messages'
import { useEffect, useRef, useState } from 'react'
import { stationsLabel } from '#/lib/copy'
import { findStations } from '#/lib/discovery'
import type { Positioned } from '#/lib/nearby'
import { findPlaces, loadStationIndex, placeOf } from '#/lib/finder'
import { DEFAULT_LANG, ORIGIN, languagesFor, localPath, splitLocalPath, type Lang } from '#/lib/site'
import type { IndexedStation, StationIndex } from '#/lib/station-index'

/**
 * The station search in the breadcrumb row: one bar, prefilled with where the
 * page is, with results dropping down beneath it.
 *
 * `initial` is the station's name on a station page, the place's name on a
 * listing and empty on a kind's index. It is not searched for until the reader
 * changes it, so focusing the bar does not open a list of the page they are on.
 * Location is read in the browser and never sent anywhere.
 */
export function SearchBar({ lang = DEFAULT_LANG, initial, loadIndex = loadStationIndex }: {
  lang?: Lang
  initial: string
  loadIndex?: typeof loadStationIndex
}) {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const [index, setIndex] = useState<StationIndex>()
  const [edited, setEdited] = useState(false)
  const [value, setValue] = useState(initial)
  const [location, setLocation] = useState<Positioned>()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [locationError, setLocationError] = useState('')
  const locationRequest = useRef(0)
  const labelled = useRef<Positioned>(undefined)
  const wrapper = useRef<HTMLDivElement>(null)
  // Safari, Firefox and iOS Safari do not focus a link or button on click, so
  // pressing one blurs the input with no relatedTarget. A press that began
  // inside the bar is not the reader leaving it. Pointer events, because they
  // cover touch and mouse alike and end wherever the pointer is released.
  const pressing = useRef(false)
  useEffect(() => {
    // After the tick, so the blur the press caused is handled first.
    const release = () => { setTimeout(() => { pressing.current = false }) }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
    }
  }, [])
  // Refocusing the input after Escape must not reopen the list its onFocus would open.
  const refocusing = useRef(false)

  useEffect(() => {
    if (!open) { pressing.current = false; return }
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
      const data = await loadIndex()
      setIndex(lang === 'en' ? data : {
        ...data,
        stations: data.stations.filter(s => languagesFor(splitLocalPath(s.path)?.path ?? s.path).includes(lang)),
      })
    } catch { setError(words(lang, 'search')) }
    finally { setLoading(false) }
  }

  function locate() {
    locationRequest.current++
    const request = locationRequest.current
    setLocation(undefined)
    setLocationError('')
    setOpen(true)
    void load()
    if (!navigator.geolocation) { setLocationError(words(lang, 'location')); return }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return
        labelled.current = undefined
        setLocation({ latitude: coords.latitude, longitude: coords.longitude })
      },
      () => { if (request === locationRequest.current) setLocationError((lang === 'en' ? 'Could not find your location. Search by station name instead.' : words(lang, 'location'))) },
      { timeout: 10000, maximumAge: 300000 },
    )
  }

  const searching = Boolean(location) || (value.trim() !== '' && edited)
  const results = index && searching ? findStations(index.stations, location, location ? '' : value, lang) : undefined

  const places = results && index && !location ? findPlaces(index, lang, value) : []

  // Name the bar for where the reader is: the nearest station's place.
  useEffect(() => {
    if (!location || !results || labelled.current === location) return
    labelled.current = location
    const nearest = [...results.tide, ...results.current].sort((a, b) => a.distance! - b.distance!)[0]
    setValue(nearest ? placeOf(nearest.station, lang) : '')
  })

  const href = (station: IndexedStation) => localPath(lang, splitLocalPath(station.path)?.path ?? station.path)

  return (
    <div
      ref={wrapper}
      role={ready ? 'search' : undefined}
      className="relative order-last w-full sm:order-none sm:ml-auto sm:w-72 print:hidden"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        setOpen(false)
        refocusing.current = true
        document.getElementById('station-search')?.focus()
        refocusing.current = false
      }}
      onPointerDown={() => { pressing.current = true }}
      onBlur={(event) => {
        if (pressing.current && !event.relatedTarget) return
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      {!ready && (
        <p className="text-sm text-sw-steel">
          {lang !== 'en' ? <a href={localPath(lang, '/tides/')}>{messages[lang].Tides}</a> : <>Browse <a className="underline" href={localPath(lang, '/tides/')}>all tides</a> or{' '}
          <a className="underline" href={localPath(lang, '/currents/')}>all currents</a>.</>}
        </p>
      )}
      {ready && (
        <>
          <label htmlFor="station-search" className="sr-only">{messages[lang]['Search stations']}</label>
          <div className="flex items-center rounded-full border border-sw-steel/40 bg-sw-navy-deep focus-within:border-sw-foam">
            <input
              id="station-search"
              type="search"
              autoComplete="off"
              value={value}
              placeholder={lang === 'en' ? 'Station or place' : messages[lang]['Search stations']}
              onFocus={(event) => {
                if (refocusing.current) return
                event.target.select()
                setOpen(true)
                void load()
              }}
              onChange={(event) => {
                locationRequest.current++
                setLocation(undefined)
                setLocationError('')
                setEdited(true)
                setValue(event.target.value)
                setOpen(true)
                void load()
              }}
              aria-expanded={open}
              aria-controls="station-search-results"
              className="min-w-0 flex-1 bg-transparent py-1.5 pl-4 text-base text-sw-paper sm:text-sm placeholder:text-sw-steel focus:outline-none"
            />
            <button type="button" onClick={locate} aria-label={messages[lang]['Use my location']} title={messages[lang]['Use my location']} className="m-1 grid size-6 shrink-0 place-items-center rounded-full bg-sw-leaf text-sw-navy-deep">
              <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="8" cy="8" r="3.5" />
                <path d="M8 1v3M8 12v3M1 8h3M12 8h3" />
              </svg>
            </button>
          </div>
          {open && (loading || error || locationError || results) && (
            <div id="station-search-results" className="absolute inset-x-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-xl border border-sw-steel/30 bg-sw-navy-deep p-4 shadow-xl sm:left-auto sm:w-[28rem]">
              {loading && <p role="status" className="text-sm text-sw-steel">{messages[lang]['Loading stations…']}</p>}
              {locationError && <p role="status" className="text-sm text-sw-foam">{locationError}</p>}
              {error && <p role="status" className="text-sm text-sw-foam">{error}</p>}
              {results && index && (
                <div className="space-y-4">
                  {places.length > 0 && <PlaceResults key={value} places={places} />}
                  {(lang === 'en' ? ['tide', 'current'] as const : ['tide'] as const).map((kind) => (
                    <StationResults lang={lang}
                      key={`${kind}:${value}:${location?.latitude ?? ''}:${location?.longitude ?? ''}`}
                      kind={kind}
                      title={messages[lang][stationsLabel(kind)]}
                      rows={results[kind]}
                      location={Boolean(location)}
                      href={href}
                    />
                  ))}
                  {(places.length > 0 || results.tide.length > 0 || results.current.length > 0) &&
                    <p className="text-xs text-sw-steel">{index.directoryAttribution} <a className="underline" href={ORIGIN + '/license/#attribution'}>{words(lang, 'credits')}</a></p>}
                  {[...new Set([...results.tide, ...results.current].map((r) => index.attributions[r.station.attribution]))].map((notice) => (
                    <p key={notice} className="text-xs text-sw-steel">{notice}</p>
                  ))}
                  {lang === 'en' && <p className="text-xs text-sw-steel">Station pages open at the current time. The nearest current station may not describe your crossing.</p>}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function PlaceResults({ places }: { places: ReturnType<typeof findPlaces> }) {
  const [shown, setShown] = useState(5)
  return (
    <div>
      <p id="place-results" className="text-sm font-semibold text-sw-paper">Places</p>
      <ul aria-labelledby="place-results" className="mt-1 space-y-1.5 text-sm text-sw-paper">
        {places.slice(0, shown).map(({ path, title, kind }) => (
          <li key={path}><a className="underline underline-offset-4" href={path}>{title} · {kind}</a></li>
        ))}
      </ul>
      {shown < places.length && (
        <button type="button" onClick={() => setShown(shown + 5)} className="mt-2 text-sm text-sw-paper underline underline-offset-4">
          Show more places
        </button>
      )}
    </div>
  )
}

function StationResults({ lang, kind, title, rows, location, href }: {
  lang: Lang
  kind: string
  title: string
  rows: { station: IndexedStation; distance?: number }[]
  location: boolean
  href: (station: IndexedStation) => string
}) {
  const [shown, setShown] = useState(5)
  return (
    <div>
      <p id={`station-results-${kind}`} className="text-sm font-semibold text-sw-paper">{title}</p>
      {rows.length === 0 ? (
        <p className="mt-1 text-sm text-sw-steel">{location ? words(lang, 'far') : words(lang, 'empty')}</p>
      ) : (
        <>
          <ul aria-labelledby={`station-results-${kind}`} className="mt-1 space-y-1.5">
            {rows.slice(0, shown).map(({ station, distance }) => (
              <li key={station.path} className="text-sm text-sw-steel">
                <a className="text-sw-paper underline underline-offset-4" href={href(station)}>{station.name}</a>{' '}
                <span>({placeOf(station, lang)})</span>
                {distance !== undefined && <> · {distance.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} nm</>}
                {!station.predictions && <> · {words(lang, 'unavailable')}</>}
              </li>
            ))}
          </ul>
          {shown < rows.length && (
            <button type="button" onClick={() => setShown(shown + 5)} className="mt-2 text-sm text-sw-paper underline underline-offset-4">
              {words(lang, 'more')}
            </button>
          )}
        </>
      )}
    </div>
  )
}
