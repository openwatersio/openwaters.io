import { useEffect, useRef, useState } from 'react'
import { type loadStationIndex, mapStations, placeOf } from '#/lib/finder'
import type { Lang } from '#/lib/site'
import type { IndexedStation, StationIndex } from '#/lib/station-index'

type FinderProps = { lang: Lang; loadIndex: typeof loadStationIndex }

export function StationFinder({ lang, loadIndex }: FinderProps) {
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => setReady(true), [])
  if (!ready) return null
  return (
    <section className="mt-6 print:hidden" aria-label="Station map">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="rounded-full border border-sw-steel/50 px-4 py-2 text-sm font-semibold text-sw-paper hover:border-sw-leaf">
        {open ? 'Hide map' : 'Explore tides and currents on a map'}
      </button>
      {open && <FinderMap lang={lang} loadIndex={loadIndex} />}
    </section>
  )
}

function FinderMap({ lang, loadIndex }: FinderProps) {
  const box = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState<StationIndex>()
  const listVisible = useRef<() => void>(undefined)
  const [shown, setShown] = useState(20)
  const [missingTiles, setMissingTiles] = useState(false)
  const [error, setError] = useState(false)
  const [selected, setSelected] = useState<IndexedStation[]>()

  useEffect(() => {
    const el = box.current!
    let gone = false
    let map: import('leaflet').Map | undefined
    let observer: ResizeObserver | undefined
    async function draw() {
      const [L, data] = await Promise.all([import('leaflet'), loadIndex(), import('leaflet/dist/leaflet.css')])
      if (gone) return
      const chart = map = L.map(el, { preferCanvas: true, scrollWheelZoom: false, minZoom: 0, zoomSnap: 0.25 })
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 17, noWrap: true,
      })
      const failed = new Set<HTMLElement>()
      const updateTiles = () => { if (!gone) setMissingTiles(failed.size > 0) }
      tiles.on('tileerror', e => { failed.add(e.tile); updateTiles() })
      const clearTile = (e: import('leaflet').TileEvent) => { failed.delete(e.tile); updateTiles() }
      tiles.on('tileunload', clearTile)
      tiles.on('tileload', clearTile)
      tiles.addTo(chart)
      chart.setMaxBounds([[-86, -180], [86, 180]])
      chart.setView([22, 0], Math.min(1.25, Math.log2(el.clientWidth / 256)))
      const style = getComputedStyle(el)
      const token = (name: string) => style.getPropertyValue('--color-sw-' + name).trim() || 'currentColor'
      const colors = { tide: token('leaf'), current: token('flood') }
      const ink = token('chart-ink')
      const rows = mapStations(data, lang)
      listVisible.current = () => {
        const bounds = chart.getBounds()
        setShown(20)
        setSelected(rows.filter(row => bounds.contains([row.latitude, row.longitude])))
      }
      for (const row of rows) {
        L.circleMarker([row.latitude, row.longitude], {
          interactive: false, radius: 5, weight: 1, color: ink, fillColor: colors[row.kind], fillOpacity: 0.95,
        }).addTo(chart)
      }
      // A single pixel can represent several stations, even at maximum zoom.
      chart.on('click', event => {
        const hits = rows.map(station => ({
          station,
          distance: chart.latLngToContainerPoint([station.latitude, station.longitude]).distanceTo(event.containerPoint),
        })).filter(hit => hit.distance <= 12).sort((a, b) => a.distance - b.distance)
        if (hits.length > 12 && chart.getZoom() < chart.getMaxZoom()) {
          const nearest = hits[0].station
          chart.setView([nearest.latitude, nearest.longitude], Math.min(chart.getZoom() + 2, chart.getMaxZoom()))
        } else {
          setShown(20)
          setSelected(hits.map(hit => hit.station))
        }
      })
      chart.on('movestart', () => setSelected(undefined))
      observer = new ResizeObserver(() => chart.invalidateSize())
      observer.observe(el)
      setIndex(data)
    }
    void draw().catch(() => { if (!gone) setError(true) })
    return () => {
      gone = true
      observer?.disconnect()
      map?.remove()
    }
  }, [lang, loadIndex])

  if (error) return <p role="status" className="mt-3 text-sw-steel">Map unavailable. Browse by place below or reopen the map to retry.</p>
  return (
    <div className="mt-4">
      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-sw-steel">
        <span><span className="inline-block size-3 rounded-full bg-sw-leaf" /> Tides</span>
        <span><span className="inline-block size-3 rounded-full bg-sw-flood" /> Currents</span>
        <span role="status">{index ? 'Select a dot to zoom in or see station links.' : 'Loading stations…'}</span>
      </div>
      {missingTiles && <p role="status">Some map tiles are unavailable. Search or browse by place below.</p>}
      <div role="region" ref={box} className="isolate h-96 w-full overflow-hidden rounded-xl bg-sw-card-fill" aria-label="Tide and current stations" />
      {index && <button type="button" className="mt-2 text-sm text-sw-paper underline" onClick={() => listVisible.current?.()}>
        List stations in this view
      </button>}
      <div aria-live="polite" className="mt-3 text-sm text-sw-paper">
        {selected?.length === 0 && <p>No stations here. Select a colored dot.</p>}
        {selected && selected.length > 0 && (
          <ul className="max-h-56 overflow-auto">
            {selected.slice(0, shown).map(row => (
              <li key={row.path}>
                <a className="inline-block py-2 underline underline-offset-4" href={row.path}>
                  {row.name} · {row.kind === 'tide' ? 'Tides' : 'Currents'} · {placeOf(row)}
                </a>
                {!row.predictions && ' · predictions may not be available'}
              </li>
            ))}
          </ul>
        )}
        {selected && shown < selected.length && (
          <button type="button" className="py-2 underline" onClick={() => setShown(shown + 20)}>Show more stations</button>
        )}
        {index && [...new Set(selected?.slice(0, shown).map(row => index.attributions[row.attribution]))].map(text => (
          <p key={text} className="text-xs wrap-anywhere text-sw-steel">{text}</p>
        ))}
      </div>
      {index && (
        <details className="mt-2 text-xs text-sw-steel">
          <summary className="cursor-pointer">Station sources</summary>
          {index.attributions.map(text => <p className="mt-2 wrap-anywhere" key={text}>{text}</p>)}
          <p className="mt-2 wrap-anywhere">{index.directoryAttribution}</p>
        </details>
      )}
    </div>
  )
}
