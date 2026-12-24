import { useEffect, useRef, useState } from 'react'
import { type loadStationIndex, mapStations, placeOf } from '#/lib/finder'
import type { Lang } from '#/lib/site'
import type { IndexedStation, StationIndex } from '#/lib/station-index'

type FinderProps = { kind: IndexedStation['kind']; lang: Lang; loadIndex: typeof loadStationIndex }

export function StationFinder({ kind, lang, loadIndex }: FinderProps) {
  const [ready, setReady] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => setReady(true), [])
  if (!ready) return null
  return (
    <section className="mt-4 print:hidden" aria-label="Station map">
      <FinderMap kind={kind} key={attempt} lang={lang} loadIndex={loadIndex} retry={() => setAttempt(attempt + 1)} />
    </section>
  )
}

function FinderMap({ kind, lang, loadIndex, retry }: FinderProps & { retry: () => void }) {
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
      chart.setView([22, 0], Math.max(0, Math.ceil(Math.log2(Math.max(el.clientWidth, el.clientHeight) / 256) * 4) / 4))
      const style = getComputedStyle(el)
      const token = (name: string) => style.getPropertyValue('--color-sw-' + name).trim() || 'currentColor'
      const colors = { tide: token('leaf'), current: token('flood') }
      const ink = token('chart-ink')
      // Paint the hub's own stations last so they remain visible where dots overlap.
      const rows = mapStations(data, lang).sort((a, b) => Number(a.kind === kind) - Number(b.kind === kind))
      listVisible.current = () => {
        const bounds = chart.getBounds()
        setShown(20)
        setSelected(rows.filter(row => bounds.contains([row.latitude, row.longitude])))
      }
      for (const row of rows) {
        L.circleMarker([row.latitude, row.longitude], {
          interactive: false, radius: 4, weight: 1, color: ink, fillColor: colors[row.kind], fillOpacity: 0.95,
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
  }, [kind, lang, loadIndex])

  if (error) return (
    <div role="status" className="mx-auto max-w-5xl px-5 py-6 text-sw-steel">
      Map unavailable. <button type="button" onClick={retry} className="underline">Retry</button> or browse by place below.
    </div>
  )
  return (
    <>
      <div className="relative isolate">
        <div role="region" ref={box} className="isolate h-[clamp(22rem,60svh,48rem)] w-full overflow-hidden bg-sw-card-fill" aria-label="Tide and current stations" />
        <div className="pointer-events-none absolute right-3 top-3 flex gap-4 rounded-lg bg-sw-navy-deep px-3 py-2 text-sm font-semibold text-sw-paper shadow-md">
          <span className="flex items-center gap-2"><span className="size-3 rounded-full bg-sw-leaf" /> Tides</span>
          <span className="flex items-center gap-2"><span className="size-3 rounded-full bg-sw-flood" /> Currents</span>
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-5 sm:px-6">
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span role="status" className="text-sw-steel">{index ? 'Select a dot to zoom in or see stations.' : 'Loading stations…'}</span>
          {index && <button type="button" className="text-sw-paper underline underline-offset-4" onClick={() => listVisible.current?.()}>
            List stations in this view
          </button>}
        </div>
        {missingTiles && <p role="status">Some map tiles are unavailable. Search or browse by place below.</p>}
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
    </>
  )
}
