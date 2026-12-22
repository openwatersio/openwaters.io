import { locales, messages } from '#/lib/messages'
import type { Lang } from '#/lib/site'
import { useMemo, type ReactNode } from 'react'
import { sunEvents } from '@openwaters/almanac'
import { tideHeight } from '#/lib/tide-display'
import { compass16, height, hhmm } from '#/lib/format'
import type { StationEvent, TideExtreme } from '#/lib/predict'
import type { BundledStation } from '#/lib/station'

/** A tide's turns or a current's events, whichever the station has. */
export type Turns = { kind: 'tide'; turns: TideExtreme[] } | { kind: 'current'; events: StationEvent[] }

export type Turn = 'high' | 'low' | 'slack' | 'flood' | 'ebb'

export interface ScheduleRow {
  time: Date
  hhmm: string
  turn: Turn
  /** Feet for a tide, knots for a current, absent at slack. */
  value?: string
  level?: number
  /** Flood and ebb only: the station's set bearing, and its sixteen-point name. */
  bearing?: number
  direction?: string
  /** Whether CHS's own prediction is the row's source. */
  chs: boolean
}

/** Rows from a tide's turns or a current's events, whichever source they came from. */
export function scheduleRows(station: BundledStation, from: Turns): ScheduleRow[] {
  const tz = station.timezone
  const set = (kind: 'flood' | 'ebb') => {
    const bearing = kind === 'flood' ? station.floodDirection : station.ebbDirection
    return bearing === undefined ? {} : { bearing, direction: compass16(bearing) }
  }
  return (from.kind === 'tide'
    ? from.turns.map((e) => ({
        time: e.time,
        level: e.level,
        turn: (e.high ? 'high' : 'low') as Turn,
        value: `${height(e.level)} ft` as string | undefined,
      }))
    : from.events.map((e) => ({
        time: e.time,
        level: e.level,
        turn: e.kind as Turn,
        value: e.kind === 'slack' ? undefined : `${Math.abs(e.level).toFixed(1)} kn`,
        ...(e.kind === 'slack' ? {} : set(e.kind)),
      }))
  ).map((t) => ({ ...t, hhmm: hhmm(t.time, tz), chs: false }))
}

const PILLS: Record<Turn, { word: string; fill: string; glyph?: string }> = {
  high: { word: 'HIGH', fill: 'bg-[#2DD4BF]', glyph: '↑' },
  low: { word: 'LOW', fill: 'bg-[#FBBF24]', glyph: '↓' },
  slack: { word: 'SLACK', fill: 'bg-[#88B868]', glyph: '•' },
  flood: { word: 'FLOOD', fill: 'bg-[#4A9FD8]' },
  ebb: { word: 'EBB', fill: 'bg-[#E8A33D]' },
}

const terms = { high: 'High tide', low: 'Low tide', slack: 'Slack', flood: 'Flood', ebb: 'Ebb' } as const

function localizedValue(row: ScheduleRow, lang: Lang, station: BundledStation) {
  if (lang === 'en' || row.level === undefined || !row.value) return row.value
  if (station.kind === 'tide') return tideHeight(row.level, station, lang)
  return Math.abs(row.level).toLocaleString(locales[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kn'
}

function Pill({ row, lang }: { row: ScheduleRow; lang: Lang }) {
  const { word, fill, glyph } = PILLS[row.turn]
  const set = row.bearing !== undefined
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.5px] text-[#00183C] [print-color-adjust:exact] ${fill}`}>
      {glyph && <span aria-hidden="true">{glyph}</span>}
      {set && (
        <span aria-hidden="true" className="inline-block" style={{ transform: `rotate(${row.bearing}deg)` }}>↑</span>
      )}
      {row.direction && <>{' '}{row.direction}</>}{' '}{lang === 'en' ? word : messages[lang][terms[row.turn]]}
    </span>
  )
}

function SunGlyph({ rising }: { rising: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M2 13h12M5 13a3 3 0 0 1 6 0" />
      <path d={rising ? 'M8 8.5V2M5.5 4.5L8 2l2.5 2.5' : 'M8 2v6.5M5.5 6L8 8.5 10.5 6'} />
    </svg>
  )
}

const monthDay = (d: Date, tz: string, lang: Lang) =>
  new Intl.DateTimeFormat(locales[lang], { timeZone: tz, month: 'short', day: 'numeric' }).format(d)
const weekday = (d: Date, tz: string, lang: Lang) =>
  new Intl.DateTimeFormat(locales[lang], { timeZone: tz, weekday: 'short' }).format(d)

/**
 * Where the day's first sunrise and sunset fall. Either may be missing: a
 * polar day or night has no crossing.
 */
function sunOf(station: BundledStation, from: Date, to: Date) {
  const events = sunEvents(from, to, { latitudeDeg: station.latitude, longitudeDeg: station.longitude })
  return {
    rise: events.find((e) => e.kind === 'rise')?.time,
    set: events.find((e) => e.kind === 'set')?.time,
  }
}

const ROW_LINE = 'border-t border-white/[0.055] print:border-sw-steel/30'

/**
 * The week as the app's schedule card: a header per local day, then its
 * turns. Every day is open — this is also the printed table and what a
 * crawler reads.
 *
 * `now` is the reader's clock, given only once the page has one; without it
 * a day is named by its weekday, never "Today", so a served page claims no
 * present. `highlightAt` is the moment the highlighted row is nearest.
 */
export function Schedule({ lang = 'en', station, rows, days, now, highlightAt, caption }: {
  lang?: Lang
  station: BundledStation
  rows: ScheduleRow[]
  /** The starts of the week's local days, plus the end of the last. */
  days: Date[]
  now?: Date
  highlightAt?: Date
  caption: ReactNode
}) {
  const tz = station.timezone
  const sun = useMemo(
    () => days.slice(0, -1).map((d, i) => sunOf(station, d, days[i + 1])),
    [station, days[0].getTime(), days.length],
  )
  const nearest = useMemo(() => {
    if (!highlightAt || rows.length === 0) return undefined
    return rows.reduce((best, r) =>
      Math.abs(r.time.getTime() - highlightAt.getTime()) < Math.abs(best.time.getTime() - highlightAt.getTime()) ? r : best)
  }, [rows, highlightAt?.getTime()])
  const nowStart = now && days.findIndex((d, i) => i < days.length - 1 && now >= d && now < days[i + 1])
  return (
    // The card is a wrapper, not the table: Tailwind's preflight collapses
    // table borders, and a collapsed table paints its border square and does
    // not clip to its own radius.
    <div className="mt-4 overflow-hidden rounded-3xl border border-sw-leaf/15 bg-white/5 print:mt-1 print:overflow-visible print:rounded-none print:border-0 print:bg-transparent">
    <table className="w-full text-sm tabular-nums print:block print:columns-2 print:gap-10">
      <caption className="px-5 pb-3 pt-4 text-left leading-relaxed text-sw-steel print:block print:p-0 print:pb-2 print:text-xs print:[column-span:all]">
        {caption}
      </caption>
      {days.slice(0, -1).map((d, i) => {
        const [from, to] = [d.getTime(), days[i + 1].getTime()]
        const today = rows.filter((r) => r.time.getTime() >= from && r.time.getTime() < to)
        const label = nowStart === i ? messages[lang].Today : nowStart !== undefined && nowStart >= 0 && nowStart + 1 === i ? messages[lang].Tomorrow : weekday(d, tz, lang)
        const { rise, set } = sun[i]
        return (
          <tbody key={from} className={`${i > 0 ? 'border-t border-white/[0.08]' : ''} print:block print:break-inside-avoid`}>
            <tr className="print:block">
              <th scope="rowgroup" colSpan={3} className="px-4 py-3 text-left font-normal print:px-0 print:py-1">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-sw-foam/90">{label}</div>
                    <div className="text-[11px] text-sw-foam/55 print:text-sw-steel">{monthDay(d, tz, lang)}</div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[#F0D890] print:text-sw-foam">
                    {rise && <span className="inline-flex items-center gap-1"><SunGlyph rising /><span className="sr-only">{messages[lang].Sunrise} </span>{hhmm(rise, tz)}</span>}
                    {set && <span className="inline-flex items-center gap-1"><SunGlyph rising={false} /><span className="sr-only">{messages[lang].Sunset} </span>{hhmm(set, tz)}</span>}
                  </div>
                </div>
              </th>
            </tr>
            {today.map((t) => {
              const on = t === nearest
              return (
                <tr
                  key={`${t.chs ? 'chs' : 'computed'}-${t.time.getTime()}`}
                  aria-current={on ? 'true' : undefined}
                  data-source={t.chs ? 'chs' : undefined}
                  className={`${ROW_LINE} ${on ? 'bg-[#88B868]/13' : ''} print:flex print:break-inside-avoid`}
                >
                  <td className={`border-l-2 py-2 pl-[14px] pr-3 text-sw-foam/85 print:w-14 print:border-0 print:py-px print:pl-0 ${on ? 'border-[#88B868]' : 'border-transparent'}`}>
                    <time dateTime={t.time.toISOString()}>{t.hhmm}</time>
                  </td>
                  <td className="py-2 pr-3 text-right font-semibold text-sw-paper print:py-px print:text-left">
                    {localizedValue(t, lang, station) ?? <span className="font-normal text-sw-paper/50">—</span>}
                    {t.chs && <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-sw-steel">CHS</span>}
                  </td>
                  <td className="w-[120px] py-2 pr-4 text-right print:py-px print:pr-0 print:text-left">
                    <Pill lang={lang} row={t} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        )
      })}
    </table>
    </div>
  )
}
