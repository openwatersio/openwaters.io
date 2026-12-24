// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchBar } from './SearchBar'

const station = (id: string, kind: 'tide' | 'current', name: string, path: string, latitude: number, longitude: number) =>
  ({ id, kind, name, path, latitude, longitude, attribution: 0, predictions: true })
const index = {
  origin: 'https://openwaters.io',
  license: '',
  attributions: ['Source notice'],
  directories: {
    '/tides/en/ge/': 'Georgia',
    '/tides/en/us/ga/': 'Georgia, United States',
    '/currents/en/us/ga/': 'Georgia, United States',
  },
  directoryAttribution: 'GeoNames',
  stations: [
    station('a', 'tide', 'Victoria', '/tides/en/ca/bc/victoria/', 48.42, -123.37),
    station('b', 'current', 'Victoria Harbour', '/currents/en/ca/bc/victoria-harbour/', 48.43, -123.38),
    station('c', 'tide', 'Seattle', '/tides/en/us/wa/seattle/', 47.6, -122.34),
  ],
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

let root: Root | undefined
let container: HTMLElement
let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  fetchMock = vi.fn(async () => ({ ok: true, json: async () => index }))
  vi.stubGlobal('fetch', fetchMock)
  container = document.createElement('div')
  document.body.append(container)
})
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  container.remove()
  vi.unstubAllGlobals()
})

async function mount(initial = 'Boston', lang: 'en' | 'fr' | 'de' | 'es' = 'en') {
  root = createRoot(container)
  await act(async () => root!.render(<SearchBar lang={lang} initial={initial} />))
  return container.querySelector('input') as HTMLInputElement
}
async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const geolocation = (impl: (ok: (p: unknown) => void, fail: () => void) => void) =>
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: impl } })

const locationButton = () => container.querySelector<HTMLButtonElement>('button[aria-label="Use my location"]')!

describe('SearchBar', () => {
  it('renders a labelled input holding the initial value and a location button', async () => {
    const input = await mount('Boston')
    expect(input.value).toBe('Boston')
    expect(container.querySelector('[role="search"]')).not.toBeNull()
    expect(container.querySelector('label')?.textContent).toBe('Search stations')
    expect(locationButton().textContent).toBe('')
    expect(locationButton().title).toBe('Use my location')
  })

  it.each([
    ['de', 'Meinen Standort verwenden'],
    ['fr', 'Utiliser ma position'],
    ['es', 'Usar mi ubicación'],
  ] as const)('renders an icon with a localized name in %s', async (lang, name) => {
    await mount('', lang)
    const html = container.innerHTML
    expect(html).toContain(`aria-label="${name}"`)
    expect(html).toContain(`title="${name}"`)
    expect(html).not.toContain(`>${name}<`)
  })

  it('loads the index once and lists matching tide and current stations on typing', async () => {
    const input = await mount()
    await act(async () => input.focus())
    await type(input, 'vict')
    await type(input, 'victo')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(container.textContent).toContain('GeoNames')
    expect(hrefs).toContain('https://openwaters.io/license/#attribution')
    expect(hrefs).toContain('/tides/en/ca/bc/victoria/')
    expect(hrefs).toContain('/currents/en/ca/bc/victoria-harbour/')
    expect(hrefs).not.toContain('/tides/en/us/wa/seattle/')
  })

  it('keeps same-name places and both station kinds distinct', async () => {
    const input = await mount('')
    await type(input, ' Georgia ')
    expect([...container.querySelectorAll('a')].map(a => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Georgia · Tides', '/tides/en/ge/'],
      ['Georgia, United States · Tides', '/tides/en/us/ga/'],
      ['Georgia, United States · Currents', '/currents/en/us/ga/'],
      ['Data credits', 'https://openwaters.io/license/#attribution'],
    ])
    expect(container.textContent).toContain('GeoNames')
  })

  it('does not search for the initial value itself', async () => {
    const input = await mount('Victoria')
    await act(async () => input.focus())
    expect(container.querySelectorAll('a')).toHaveLength(0)
  })

  it('allows an intentional place query identical to the page name', async () => {
    const input = await mount('Georgia')
    await type(input, '')
    await type(input, 'Georgia')
    expect(container.querySelector('a[href="/tides/en/ge/"]')).not.toBeNull()
  })

  it('distinguishes identical Sawyer Key station names', async () => {
    const pair = ['8724369', '8724370'].map((id, i) =>
      station('noaa/' + id, 'tide', 'Sawyer Key', '/tides/en/us/fl/sawyer-key-' + (i ? 'outside' : 'inside') + '-cudjoe-channel/', 24.7583, -81.5617))
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ ...index, stations: [...index.stations, ...pair] }) })
    await type(await mount(''), 'Sawyer Key')
    for (const row of pair) expect(container.textContent).toContain(row.id)
  })

  it('fills the bar with the nearest place and lists nearby stations in nm', async () => {
    geolocation((ok) => ok({ coords: { latitude: 48.42, longitude: -123.37 } }))
    await mount()
    const button = locationButton()
    await act(async () => button.click())
    await act(async () => {})
    expect((container.querySelector('input') as HTMLInputElement).value).toBe('CA / BC')
    expect(container.textContent).toMatch(/\d+\.\d nm/)
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain('/tides/en/ca/bc/victoria/')
  })

  it('says so when the location cannot be found', async () => {
    geolocation((_ok, fail) => fail())
    await mount()
    const button = locationButton()
    await act(async () => button.click())
    expect(container.textContent).toContain('Could not find your location. Search by station name instead.')
  })

  it('closes the results on Escape and on an outside click', async () => {
    const input = await mount()
    await type(input, 'vict')
    expect(container.querySelectorAll('a').length).toBeGreaterThan(0)
    await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(container.querySelectorAll('a')).toHaveLength(0)
    await type(input, 'vict2')
    await type(input, 'vict')
    expect(container.querySelectorAll('a').length).toBeGreaterThan(0)
    await act(async () => { document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })) })
    expect(container.querySelectorAll('a')).toHaveLength(0)
  })

  it('closes the results on Escape from a result link and returns focus to the input', async () => {
    const input = await mount()
    await type(input, 'vict')
    const link = container.querySelector('a') as HTMLAnchorElement
    await act(async () => link.focus())
    await act(async () => { link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(container.querySelectorAll('a')).toHaveLength(0)
    expect(document.activeElement).toBe(input)
  })

  it('closes the results when focus leaves the bar, and keeps them while it moves inside', async () => {
    const input = await mount()
    await type(input, 'vict')
    const link = container.querySelector('a') as HTMLAnchorElement
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: link })) })
    expect(container.querySelectorAll('a').length).toBeGreaterThan(0)
    const outside = document.createElement('button')
    document.body.append(outside)
    await act(async () => { link.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside })) })
    expect(container.querySelectorAll('a')).toHaveLength(0)
    outside.remove()
  })

  const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })

  it('keeps the list open when focus goes nowhere after a press inside it, as in Safari and Firefox', async () => {
    // These browsers do not focus a link or button on click, so the input's
    // blur arrives with no relatedTarget before the click lands.
    const input = await mount()
    await type(input, 'vict')
    const link = container.querySelector('a') as HTMLAnchorElement
    await act(async () => { link.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null })) })
    expect(container.querySelectorAll('a').length).toBeGreaterThan(0)
  })

  it('stops excusing a null-target blur once the press ended outside the bar', async () => {
    const input = await mount()
    await type(input, 'vict')
    const link = container.querySelector('a') as HTMLAnchorElement
    await act(async () => { link.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
    await act(async () => { document.body.dispatchEvent(new Event('pointerup', { bubbles: true })) })
    await tick()
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null })) })
    expect(container.querySelectorAll('a')).toHaveLength(0)
  })

  it('forgets a press that was cancelled, as a touch that became a scroll is', async () => {
    const input = await mount()
    await type(input, 'vict')
    const link = container.querySelector('a') as HTMLAnchorElement
    await act(async () => { link.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
    await act(async () => { window.dispatchEvent(new Event('pointercancel')) })
    await tick()
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null })) })
    expect(container.querySelectorAll('a')).toHaveLength(0)
  })

  it('closes the list on a null-target blur after a press outside the bar', async () => {
    const input = await mount()
    await type(input, 'vict')
    await act(async () => { document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })) })
    await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null })) })
    expect(container.querySelectorAll('a')).toHaveLength(0)
  })

  it('keeps the same labelled location icon before and after a successful request', async () => {
    geolocation((ok) => ok({ coords: { latitude: 48.42, longitude: -123.37 } }))
    await mount()
    const before = locationButton()
    expect(before.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    await act(async () => before.click())
    await act(async () => {})
    const after = locationButton()
    expect(after).toBe(before)
    expect(after.title).toBe('Use my location')
    expect(after.textContent).toBe('')
    expect(after.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    // Still works: a second press asks again.
    const calls = vi.fn()
    geolocation((ok) => { calls(); ok({ coords: { latitude: 47.6, longitude: -122.34 } }) })
    await act(async () => after.click())
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it('stays labelled while the position has not arrived or was refused', async () => {
    geolocation((_ok, fail) => fail())
    await mount()
    const button = locationButton()
    await act(async () => button.click())
    expect(locationButton().textContent).toBe('')
    expect(locationButton().title).toBe('Use my location')
  })

  it('exposes the results list to the input and labels each group', async () => {
    const input = await mount()
    await type(input, 'vict')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector(`#${input.getAttribute('aria-controls')}`)).not.toBeNull()
    expect(container.querySelector('h3')).toBeNull()
    for (const ul of container.querySelectorAll('ul')) {
      expect(container.querySelector(`#${ul.getAttribute('aria-labelledby')}`)).not.toBeNull()
    }
  })

  it('links to the indexes before hydration instead of showing the input', () => {
    const html = renderToStaticMarkup(<SearchBar lang="en" initial="Boston" />)
    expect(html).not.toContain('<input')
    expect(html).not.toContain('role="search"')
    expect(html).toContain('href="/tides/en/"')
    expect(html).toContain('href="/currents/en/"')
  })
})
