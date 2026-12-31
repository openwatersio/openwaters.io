import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Schedule, scheduleRows, type Turns } from './Schedule'
import { dayStart } from '#/lib/format'
import type { BundledStation } from '#/lib/station'

const base = { source: 'bundled' as const, constituents: [] }

const boston: BundledStation = {
  ...base, id: 'noaa/8443970', kind: 'tide', slug: 'boston', name: 'Boston', path: '/tides/us/ma/boston/',
  latitude: 42.3539, longitude: -71.0503, timezone: 'America/New_York',
}
const pass: BundledStation = {
  ...base, id: 'noaa/PUG1701', kind: 'current', slug: 'pass', name: 'The Pass', path: '/currents/us/wa/pass/',
  latitude: 48.4, longitude: -122.64, timezone: 'America/Los_Angeles', floodDirection: 250, ebbDirection: 70,
}
const arctic: BundledStation = {
  ...boston, id: 'x/arctic', slug: 'arctic', name: 'Arctic', latitude: 78.22, longitude: 15.65, timezone: 'Arctic/Longyearbyen',
}

const now = new Date('2026-12-11T15:00:00Z') // 10:00 in Boston
const week = (s: BundledStation) => Array.from({ length: 8 }, (_, i) => dayStart(now, s.timezone, i))

const tideTurns = (...t: [string, number, boolean][]): Turns => ({
  kind: 'tide', turns: t.map(([time, level, high]) => ({ time: new Date(time), level, high })),
})

const render = (station: BundledStation, turns: Turns, extra: Partial<Parameters<typeof Schedule>[0]> = {}) =>
  renderToStaticMarkup(
    <Schedule station={station} rows={scheduleRows(station, turns)} days={week(station)} now={now} highlightAt={now} caption={<>Caption text.</>} {...extra} />,
  )

const text = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')

const TIDE = tideTurns(
  ['2026-12-11T09:10:00Z', 0.5, false], // 04:10
  ['2026-12-11T15:20:00Z', 6.2, true], // 10:20
  ['2026-12-12T03:00:00Z', -0.04, false], // 22:00 on the 11th
  ['2026-12-14T15:20:00Z', 9.9, true],
)

describe('Schedule', () => {
  it('groups rows under one header per local day, seven days', () => {
    const html = render(boston, TIDE)
    const heads = [...html.matchAll(/<th[^>]*scope="rowgroup"[^>]*>([\s\S]*?)<\/th>/g)].map((m) => text(m[1]).trim())
    expect(heads).toHaveLength(7)
    expect(heads[0]).toMatch(/^Today Dec 11/)
    expect(heads[1]).toMatch(/^Tomorrow Dec 12/)
    expect(heads[2]).toMatch(/^Sun Dec 13/)
    expect(heads[6]).toMatch(/^Thu Dec 17/)
    expect(html.match(/<tbody/g)).toHaveLength(7)
  })

  it("keeps the shared day's name as a weekday when there is no clock to say today", () => {
    const html = render(boston, TIDE, { now: undefined })
    expect(html).not.toMatch(/Today|Tomorrow/)
    expect(html).toContain('Fri')
  })

  it("shows sunrise and sunset in the station's zone, and none on a polar night", () => {
    const first = render(boston, TIDE).match(/<th[^>]*scope="rowgroup"[\s\S]*?<\/th>/)![0]
    expect(text(first)).toMatch(/Sunrise 07:\d\d/)
    expect(text(first)).toMatch(/Sunset 16:\d\d/)
    const polar = render(arctic, tideTurns())
    expect(polar).not.toMatch(/Sun(rise|set) /)
  })

  it('reads a tide row as time, height, pill', () => {
    const html = render(boston, TIDE)
    const row = html.match(/<tr[^>]*>(?:(?!<\/tr>)[\s\S])*10:20[\s\S]*?<\/tr>/)![0]
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]).trim())
    expect(cells).toEqual(['10:20', '6.2 ft', '↑ HIGH'])
    expect(row).toContain('#2DD4BF')
    expect(row).toMatch(/<span[^>]*aria-hidden="true"[^>]*>↑<\/span>/)
    const low = html.match(/<tr[^>]*>(?:(?!<\/tr>)[\s\S])*04:10[\s\S]*?<\/tr>/)![0]
    expect(low).toContain('#FBBF24')
    expect(text(low)).toContain('↓ LOW')
  })

  it('never shows a negative zero', () => {
    const html = render(boston, TIDE)
    expect(html).toContain('0.0 ft')
    expect(html).not.toContain('-0.0')
  })

  it('reads a current row, with the set direction where the station has one', () => {
    const turns: Turns = {
      kind: 'current',
      events: [
        { kind: 'slack', time: new Date('2026-12-11T14:00:00Z'), level: 0 },
        { kind: 'flood', time: new Date('2026-12-11T17:00:00Z'), level: 2.3 },
        { kind: 'ebb', time: new Date('2026-12-11T23:00:00Z'), level: -1.5 },
      ],
    }
    const html = render(pass, turns)
    const rows = [...html.matchAll(/<tr[^>]*>(?:(?!<\/tr>)[\s\S])*?<td[\s\S]*?<\/tr>/g)].map((m) => text(m[0]).trim())
    expect(rows[0]).toContain('—')
    expect(rows[0]).toContain('SLACK')
    expect(rows[1]).toContain('2.3 kn')
    expect(rows[1]).toMatch(/WSW\s+FLOOD/)
    expect(rows[2]).toContain('1.5 kn')
    expect(rows[2]).toMatch(/ENE\s+EBB/)
    expect(html).toContain('#88B868')
    expect(html).toContain('#4A9FD8')
    expect(html).toContain('#E8A33D')
    expect(html).toContain('rotate(250deg)')
    expect(html).toContain('rotate(70deg)')
  })

  it('omits the arrow and compass point where the station has no bearing', () => {
    const { floodDirection, ebbDirection, ...bare } = pass
    void floodDirection; void ebbDirection
    const html = render(bare, { kind: 'current', events: [{ kind: 'flood', time: new Date('2026-12-11T17:00:00Z'), level: 2 }] })
    expect(html).toContain('FLOOD')
    expect(html).not.toContain('rotate(')
  })

  it('highlights exactly one row, the nearest the anchor', () => {
    const html = render(boston, TIDE)
    expect(html.match(/aria-current="true"/g)).toHaveLength(1)
    const row = html.match(/<tr[^>]*aria-current="true"[\s\S]*?<\/tr>/)![0]
    expect(row).toContain('10:20')
    const shared = render(boston, TIDE, { highlightAt: new Date('2026-12-14T14:00:00Z') })
    expect(shared.match(/<tr[^>]*aria-current="true"[\s\S]*?<\/tr>/)![0]).toContain('9.9 ft')
  })

  it('highlights nothing until there is an anchor', () => {
    expect(render(boston, TIDE, { highlightAt: undefined })).not.toContain('aria-current')
  })

  it('marks CHS rows', () => {
    const rows = scheduleRows(boston, TIDE).map((r, i) => ({ ...r, chs: i === 1 }))
    const html = renderToStaticMarkup(<Schedule station={boston} rows={rows} days={week(boston)} caption="c" />)
    expect(html.match(/>CHS</g)).toHaveLength(1)
    expect(html).toContain('data-source="chs"')
  })

  it('renders a header for a day with no turns', () => {
    const html = render(boston, tideTurns(['2026-12-11T15:20:00Z', 6.2, true]))
    expect(html.match(/scope="rowgroup"/g)).toHaveLength(7)
  })

  it('draws the card on a wrapper, so the rounded border is clipped and not collapsed', () => {
    const html = render(boston, TIDE)
    expect(html).toMatch(/^<div class="[^"]*overflow-hidden[^"]*rounded-3xl[^"]*border[^"]*"><table/)
    expect(html.match(/<table[^>]*>/)![0]).not.toMatch(/border|rounded|overflow/)
  })

  it('carries the caption', () => {
    expect(render(boston, TIDE)).toMatch(/<caption[^>]*>Caption text\.<\/caption>/)
  })
})

it.each([
  ['de', 'de', 'Hochwasser', 'Niedrigwasser', 'Heute'],
  ['fr', 'ca/qc', 'Marée haute', 'Marée basse', 'Aujourd’hui'],
  ['es', 'mx', 'Pleamar', 'Bajamar', 'Hoy'],
] as const)('renders the %s draft using app terminology and metric heights', (lang, region, high, low, today) => {
  const html = render({ ...boston, path: `/tides/${region}/test/` }, TIDE, { lang })
  for (const term of [high, low, today, '1,9 m']) expect(html).toContain(term)
  expect(html).not.toContain(' ft')
})
