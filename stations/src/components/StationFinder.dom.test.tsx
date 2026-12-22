// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { createIndexLoader } from '#/lib/finder'
import { StationFinder } from './StationFinder'

const handlers = new Map<string, (event: object) => void>()
const chart = {
  setMaxBounds: vi.fn(), setView: vi.fn(), remove: vi.fn(), invalidateSize: vi.fn(),
  on: (name: string, callback: (event: object) => void) => handlers.set(name, callback),
  latLngToContainerPoint: () => ({ distanceTo: () => 0 }),
}
vi.mock('leaflet', () => ({
  map: () => chart,
  circleMarker: () => ({ addTo: vi.fn() }),
  tileLayer: () => ({ addTo: vi.fn() }),
}))

it('loads on demand and keeps both links when pins overlap', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const stations = [
    { name: 'Port', kind: 'tide', path: '/tides/en/us/wa/port/' },
    { name: 'Port', kind: 'current', path: '/currents/en/us/wa/port/' },
  ].map(row => ({ ...row, latitude: 48, longitude: -123 }))
  const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ stations, attributions: ['Source'] }) }))
  vi.stubGlobal('fetch', fetch)
  const box = document.createElement('div')
  const root = createRoot(box)
  try {
    await act(async () => root.render(<StationFinder lang="en" loadIndex={createIndexLoader()} />))
    expect(fetch).not.toHaveBeenCalled()
    const button = box.querySelector('button')!
    await act(async () => {
      button.click()
    })
    await act(async () => { await vi.dynamicImportSettled() })
    expect(fetch).toHaveBeenCalledTimes(1)
    await act(async () => { handlers.get('click')!({}) })
    expect([...box.querySelectorAll('li a')].map(link => link.getAttribute('href'))).toEqual(stations.map(s => s.path))
    expect(box.textContent).toContain('Source')
    await act(async () => { button.click() })
    expect(chart.remove).toHaveBeenCalledOnce()
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  }
})

it('shares one index between search and map, retrying after a failed load', async () => {
  const fetch = vi.fn().mockResolvedValueOnce({ ok: false })
    .mockResolvedValue({ ok: true, json: async () => ({ stations: [], attributions: [] }) })
  vi.stubGlobal('fetch', fetch)
  try {
    const load = createIndexLoader()
    await expect(load()).rejects.toThrow()
    const first = load()
    expect(load()).toBe(first)
    await first
    expect(load()).toBe(first)
    expect(fetch).toHaveBeenCalledTimes(2)
  } finally {
    vi.unstubAllGlobals()
  }
})
