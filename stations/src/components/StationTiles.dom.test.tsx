// @vitest-environment happy-dom
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { TideChart, TideRange } from './TideChart'
import { words } from '#/lib/words'
import { fortnightWindow } from '@slackwater/react'
import { StationTiles, useMomentStore, type MomentStore } from './StationTiles'
import { loadCatalogue } from '#/lib/catalogue'
import * as predict from '#/lib/predict'
import { computedReadings } from '#/lib/readings'
import type { BundledStation } from '#/lib/station'

// Every month of turns the tiles compute passes through here, so a test can
// see when one is computed and around which moment.
vi.mock('#/lib/predict', async (original) => {
  const real = await original<typeof import('#/lib/predict')>()
  return { ...real, tideExtremes: vi.fn(real.tideExtremes) }
})
const tideExtremes = vi.mocked(predict.tideExtremes)
/** The starts of the month-long windows computed so far, as the ranking asks for them. */
const months = () => tideExtremes.mock.calls.filter(([, , hours]) => hours > 24 * 25).map(([, start]) => start.getTime())

const seattle = (loadCatalogue() as BundledStation[]).find((s) => s.id === 'noaa/9447130')!
const tz = seattle.timezone
const H = 3_600_000
const DAY = 24 * H
// A perigean spring afternoon, whose swing ranks in its month's top tenth.
const SPRING = Date.parse('2026-11-24T23:30:00Z')
const readings = computedReadings(seattle, new Date(SPRING - 96 * H), 276)
/** Twenty days before the spring, so the spring lies outside the month ranked around it. */
const EARLIER = SPRING - 20 * DAY
/** Turns from before `EARLIER` to past the spring, so the tile has a swing to read at each. */
const wide = computedReadings(seattle, new Date(EARLIER - 2 * DAY), 25 * 24)

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
beforeEach(() => {
  vi.useFakeTimers()
  tideExtremes.mockClear()
})

let root: Root | undefined
let host: HTMLElement
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  vi.useRealTimers()
})

let store: MomentStore
function Harness({ initial, strip }: { initial?: number; strip: typeof readings }) {
  store = useMomentStore(initial)
  return <StationTiles station={seattle} readings={strip} moment={store} initial={initial} />
}
function mount(initial?: number, strip = readings) {
  host = document.createElement('div')
  root = createRoot(host)
  act(() => root!.render(<Harness initial={initial} strip={strip} />))
}
const range = () => host.querySelector('.sw-card')!.textContent ?? ''
const at = (time: number) => act(() => store.set(time))
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const windowStart = (time: number) => Date.parse(fortnightWindow(time, tz).start)

describe('StationTiles in the browser', () => {
  it('reads unranked at once, and ranks the month only once the strip has rested a second', () => {
    mount()
    expect(range()).toMatch(/^Range—/)
    at(SPRING)
    expect(range()).toMatch(/(low to high|high to low)/)
    expect(months()).toEqual([])
    wait(999)
    expect(months()).toEqual([])
    wait(1)
    expect(months()).toEqual([windowStart(SPRING)])
    expect(range()).toMatch(/beyond normal here|the fortnight's biggest/)
  })

  it('waits while the strip keeps moving', () => {
    mount()
    for (let i = 0; i < 5; i++) {
      at(SPRING + i * H)
      wait(600)
    }
    expect(months()).toEqual([])
    wait(1000)
    // Around the first moment, not the last one passed through.
    expect(months()).toEqual([windowStart(SPRING)])
  })

  it('holds the month while the moment stays inside it', () => {
    mount()
    at(SPRING)
    wait(1000)
    at(SPRING + 3 * DAY)
    wait(2000)
    at(SPRING - 10 * DAY)
    wait(2000)
    expect(months()).toEqual([windowStart(SPRING)])
  })

  it('starts again around the first moment outside it, and forgets one the strip came back from', () => {
    mount()
    at(SPRING)
    wait(1000)
    // Out, then back inside before the timer: nothing to re-rank.
    at(SPRING + 20 * DAY)
    wait(300)
    at(SPRING + DAY)
    wait(2000)
    expect(months()).toEqual([windowStart(SPRING)])
    // Out to one moment, then on to another outside both months: the first is kept.
    at(SPRING + 40 * DAY)
    wait(300)
    at(SPRING + 41 * DAY)
    wait(1000)
    expect(months()).toEqual([windowStart(SPRING), windowStart(SPRING + 40 * DAY)])
  })

  it('reads unranked, not against the month it left, until the new month is ranked', () => {
    mount(undefined, wide)
    at(EARLIER)
    wait(1000)
    // On to the perigean spring, outside that month, as after Now from a
    // link weeks back: against the earlier month it would stand out.
    at(SPRING)
    expect(range()).toMatch(/(low to high|high to low)/)
    wait(1000)
    expect(months()).toEqual([windowStart(EARLIER), windowStart(SPRING)])
    expect(range()).toMatch(/beyond normal here|the fortnight's biggest/)
  })

  it("re-ranks the same month, unranked meanwhile, when the strip's turns change as CHS's day lands", () => {
    mount()
    at(SPRING)
    wait(1000)
    expect(months()).toEqual([windowStart(SPRING)])
    expect(range()).toMatch(/beyond normal here|the fortnight's biggest/)
    // The strip's highs raised a foot, as a merged port's CHS day can raise them.
    const raised = readings.kind === 'tide'
      ? { ...readings, extremes: readings.extremes.map((e) => (e.high ? { ...e, level: e.level + 1 } : e)) }
      : readings
    act(() => root!.render(<Harness strip={raised} />))
    expect(range()).toMatch(/(low to high|high to low)/)
    wait(1000)
    expect(months()).toEqual([windowStart(SPRING), windowStart(SPRING)])
    expect(range()).toMatch(/beyond normal here|the fortnight's biggest/)
  })

  it("ranks a shared link's moment after hydration, never in the render", () => {
    mount(SPRING)
    expect(range()).toMatch(/(low to high|high to low)/)
    expect(months()).toEqual([])
    wait(1000)
    expect(months()).toEqual([windowStart(SPRING)])
  })
})

describe('localized tide range parity', () => {
  it.each([
    ['de', '/tides/de/', 'Europe/Berlin', '2026-03-27T12:00:00Z'],
    ['fr', '/tides/ca/qc/', 'America/Toronto', '2026-10-30T12:00:00Z'],
    ['es', '/tides/us/pr/', 'America/Puerto_Rico', '2026-10-30T12:00:00Z'],
  ] as const)('keeps the English ranking delay and seven bars in %s', (lang, path, timezone, date) => {
    const station = { ...seattle, path, timezone }
    const start = Date.parse(date)
    const data = computedReadings(station, new Date(start - 5 * DAY), 24 * 16)
    if (data.kind !== 'tide') throw Error('expected a tide')
    const strip = data
    // A changed strip can move the month's biggest swing. Both tiles must rank the replacement.
    const turn = strip.extremes.find(e => e.high && +e.time > start)!
    turn.level += 100
    function Compare() {
      store = useMomentStore()
      const time = useSyncExternalStore(store.subscribe, store.get)
      return <>
        <div id="english"><StationTiles station={station} readings={strip} moment={store} /></div>
        <div id="translated"><TideRange station={station} readings={strip} time={time} lang={lang} /></div>
      </>
    }
    host = document.createElement('div')
    root = createRoot(host)
    act(() => root!.render(<Compare />))
    expect(host.querySelector('#translated figure')).toBeNull()
    expect(months()).toEqual([])
    at(+turn.time - 60000)
    const translated = () => host.querySelector('#translated')!
    expect(translated().textContent).toContain(words(lang, 'risingRange'))
    wait(999)
    expect(months()).toEqual([])
    wait(1)
    expect(months()).toHaveLength(2)
    // Raising one high affects both adjacent swings. The lower of its two lows wins.
    const i = strip.extremes.indexOf(turn)
    const risingWins = strip.extremes[i - 1].level < strip.extremes[i + 1].level
    const checkRank = (largest: boolean) => {
      expect(range()).toContain(largest ? "the fortnight's biggest" : 'beyond normal here')
      expect(translated().textContent).toContain(words(lang, largest ? 'largestRange' : 'exceptionalRange'))
    }
    checkRank(risingWins)
    at(+turn.time)
    checkRank(!risingWins)
    const compareBars = () => {
      const styles = (el: Element) => [...el.children].map(bar => bar.getAttribute('style'))
      const english = host.querySelector('#english [aria-label^="Daily tide ranges"]')!
      const local = translated().querySelector('[role="img"]')!
      expect(styles(local)).toEqual(styles(english))
      const feet = [...english.getAttribute('aria-label')!.matchAll(/: ([0-9.]+) ft/g)]
      const values = [...translated().querySelectorAll('li')].map(li =>
        parseFloat(li.textContent!.split(' · ')[1].replace(',', '.')))
      expect(feet).toHaveLength(7)
      for (const [i, match] of feet.entries()) {
        // English rounds to a tenth of a foot before this comparison. The translated
        // number rounds independently to a tenth of a metre, so allow both roundings.
        const expected = Number(match[1]) * (lang === 'es' ? 1 : 0.3048)
        expect(Math.abs(values[i] - expected)).toBeLessThanOrEqual(lang === 'es' ? 0 : 0.066)
      }
    }
    compareBars()
    const bars = translated().querySelector('[role="img"]')!
    expect(bars.children).toHaveLength(7)
    const list = [...translated().querySelectorAll('li')]
    expect(list).toHaveLength(7)
    expect(list[0].getAttribute('aria-current')).toBe('date')
    expect(new Set(list.map(li => li.textContent?.split(' · ')[0])).size).toBe(7)
    for (const li of list) expect(li.textContent).toContain(lang === 'es' ? ' ft' : ' m')
    for (const offset of [3, 6, -1]) {
      at(+turn.time + offset * DAY)
      compareBars()
      expect(translated().querySelectorAll('li[aria-current="date"]')).toHaveLength(1)
    }
    expect(months()).toHaveLength(2)
  })
})

it('updates the range from the translated chart slider and follows Now again', () => {
  if (readings.kind !== 'tide') throw Error('expected a tide')
  const move = vi.fn()
  const now = vi.fn()
  host = document.createElement('div')
  root = createRoot(host)
  const selected = readings.timeline.findIndex(point => +point.time >= SPRING + 2 * DAY)
  const render = (time?: number) => act(() => root!.render(
    <TideChart station={seattle} readings={readings} lang="es" at={new Date(time ?? SPRING)}
      selected={time} now={SPRING} onMove={move} onNow={now} />,
  ))
  render()
  const current = () => host.querySelector('li[aria-current="date"]')?.textContent
  const initial = current()
  expect(initial).toBeTruthy()
  const slider = host.querySelector('input')!
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    set.call(slider, String(selected))
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const time = +readings.timeline[selected].time
  expect(move).toHaveBeenCalledWith(time)
  expect(current()).not.toBe(initial)
  const changed = current()
  render(time)
  expect(current()).toBe(changed)
  act(() => host.querySelector('button')!.click())
  expect(now).toHaveBeenCalledWith(SPRING)
  render()
  expect(current()).toBe(initial)
})
