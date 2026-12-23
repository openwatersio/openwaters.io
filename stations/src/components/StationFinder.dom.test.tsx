// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { createIndexLoader } from '#/lib/finder'
import { StationFinder } from './StationFinder'

const handlers = new Map<string, (event: object) => void>()
const chart = {
  getBounds: () => ({ contains: ([lat]: number[]) => lat === 48 }),
  getZoom: vi.fn(() => 2), getMaxZoom: () => 17,
  setMaxBounds: vi.fn(), setView: vi.fn(), remove: vi.fn(), invalidateSize: vi.fn(),
  on: (name: string, callback: (event: object) => void) => handlers.set(name, callback),
  latLngToContainerPoint: ([lat]: number[]) => ({ distanceTo: () => lat === 48 || chart.getZoom() > 2 ? 12 : 12.01 }),
}
vi.mock('leaflet', () => ({
  map: () => chart,
  circleMarker: () => ({ addTo: vi.fn() }),
  tileLayer: () => ({ addTo: vi.fn(), on: chart.on }),
}))

it('loads on demand and keeps both links when pins overlap', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const stations = [
    { name: 'Port', kind: 'tide', path: '/tides/en/us/wa/port/' },
    { name: 'Port', kind: 'current', path: '/currents/en/us/wa/port/' },
  ].map(row => ({ ...row, id: row.kind, predictions: false, attribution: 0, latitude: 48, longitude: -123 }))
  for (let i = 0; i < 11; i++) stations.push({ ...stations[0], latitude: 49, path: '/tides/en/us/wa/test-' + i + '/' })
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
    expect([...box.querySelectorAll('li a')].map(link => link.getAttribute('href'))).toEqual(stations.slice(0, 2).map(s => s.path))
    expect(box.textContent).toContain('Source')
    expect(box.textContent).toContain('predictions may not be available')
    await act(async () => { handlers.get('movestart')!({}) })
    await act(async () => { box.querySelectorAll('button')[1].click() })
    expect(box.querySelectorAll('li a')).toHaveLength(2)
    const tile = document.createElement('img')
    await act(async () => { handlers.get('tileerror')!({ tile }) })
    expect(box.textContent).toContain('tiles are unavailable')
    await act(async () => { handlers.get('tileunload')!({ tile }) })
    expect(box.textContent).not.toContain('tiles are unavailable')
    chart.getZoom.mockReturnValue(3)
    await act(async () => { handlers.get('click')!({}) })
    expect(chart.setView).toHaveBeenCalledWith([48, -123], 5)
    chart.getZoom.mockReturnValue(17)
    await act(async () => { handlers.get('click')!({}) })
    expect(box.querySelectorAll('li a')).toHaveLength(13)
    await act(async () => { button.click() })
    expect(chart.remove).toHaveBeenCalledOnce()
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  }
})

it('shares one index between search and map, retrying after a failed load', async () => {
  const fetch = vi.fn().mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ stations: [], attributions: [] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ stations: [{ id: 'bad', latitude: null }], attributions: [] }) })
    .mockResolvedValue({ ok: true, json: async () => ({ stations: ['tide', 'current'].map(kind => ({
      id: kind, name: 'Port', path: '/' + kind + 's/en/us/wa/port/', kind, latitude: 48, longitude: -123, predictions: true, attribution: 0,
    })), attributions: ['Source'] }) })
  vi.stubGlobal('fetch', fetch)
  try {
    const load = createIndexLoader()
    await expect(load()).rejects.toThrow()
    await expect(load()).rejects.toThrow('Incomplete')
    await expect(load()).rejects.toThrow('bad')
    const first = load()
    expect(load()).toBe(first)
    await first
    expect(load()).toBe(first)
    expect(fetch).toHaveBeenCalledTimes(4)
  } finally {
    vi.unstubAllGlobals()
  }
})
