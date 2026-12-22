import { swingRanges, peakRank } from '@slackwater/engine'
import { RangeOutlook, rangeTile } from '@slackwater/react'
import { useRangeWeek, useRanking, type StripTurns } from './StationTiles'
import type { BundledStation } from '#/lib/station'
import { moonIllumination, sunEvents } from '@openwaters/almanac'
import { useMemo, useState } from 'react'
import { dayStart, FEET_PER_METRE, height, hhmm } from '#/lib/format'
import { locales, messages } from '#/lib/messages'
import type { Sample } from '#/lib/predict'
import type { TideReadings } from '#/lib/readings'
import type { Lang } from '#/lib/site'
import type { Station } from '#/lib/station'
import { words } from '#/lib/words'

export const inFeet = (station: Station) => station.path.startsWith('/tides/us/')

export function tideHeight(level: number, station: Station, lang: Lang) {
  const feet = inFeet(station)
  const value = Number(height(feet ? level : level / FEET_PER_METRE))
  return value.toLocaleString(locales[lang], { minimumFractionDigits: 1 }) + (feet ? ' ft' : ' m')
}

type Props = { station: Station; lang: Lang; readings: TideReadings; at: Date; live?: Sample[] }

export function TidePlot({ station, lang, readings, at, live = [] }: Props) {
  const time = at.getTime()
  const first = readings.timeline[0]?.time.getTime()
  const last = readings.timeline.at(-1)?.time.getTime()
  if (first === undefined || last === undefined || last <= first) return null
  const day = 86400000
  const start = Math.max(first, Math.min(time - day / 2, last - day))
  const end = Math.min(start + day, last)
  const visible = (s: Sample) => +s.time >= start && +s.time <= end
  const points = readings.timeline.filter(visible)
  const gauge = live.filter(visible)
  const turns = readings.extremes.filter(visible)
  let min = Infinity, max = -Infinity
  for (const { level } of [...points, ...gauge, ...turns]) {
    min = Math.min(level, min)
    max = Math.max(level, max)
  }
  if (!points.length) return null
  const x = (t: number) => 76 + (t - start) / (end - start) * 608
  const y = (h: number) => max === min ? 138 : 218 - (h - min) / (max - min) * 160
  const label = (h: number) => tideHeight(h, station, lang)
  return (
    <svg viewBox="0 0 720 276" role="img" aria-label={words(lang, 'chart')} width="100%" fill="#e4f0e4" fontSize="16">
      {[max, (max + min) / 2, min].map((h, i) => (
        <g key={i}>
          <path d={`M76 ${y(h)}H684`} stroke="#52657b" />
          <text x="68" y={y(h) + 5} textAnchor="end">{label(h)}</text>
        </g>
      ))}
      {[0, 1, 2, 3, 4].map(i => {
        const t = start + (end - start) * i / 4
        return <text key={i} x={x(t)} y="270" textAnchor="middle">{hhmm(new Date(t), station.timezone)}</text>
      })}
      <polyline points={points.map(p => `${x(+p.time)},${y(p.level)}`).join(' ')} fill="none" stroke="#2dd4bf" strokeWidth="3" />
      {gauge.map(p => <circle key={+p.time} cx={x(+p.time)} cy={y(p.level)} r="2" fill="#f0d890" />)}
      {turns.map(p => (
        <g key={+p.time} transform={`translate(${x(+p.time)} ${y(p.level)})`}>
          <circle r="4" />
          <text textAnchor="middle" y={p.high ? -12 : 24}>{hhmm(p.time, station.timezone)}</text>
        </g>
      ))}
      {time >= start && time <= end && <path d={`M${x(time)} 35V245`} stroke="#fcfcfc" strokeDasharray="4 4" />}
    </svg>
  )
}

export function TideChart(props: Props & { onMove: (time: number) => void; onNow: (time: number) => void; now?: number; selected?: number }) {
  const { station, lang, readings, at, onMove, onNow, now } = props
  // Keep a drag visible until the page commits its debounced selection or advances the live clock.
  const [selection, setSelection] = useState<{ time: number; from: number }>()
  if (selection && selection.from !== +at) setSelection(undefined)
  const drag = selection?.from === +at ? selection?.time : undefined
  const points = readings.timeline
  if (!points.length) return <p>{words(lang, 'error')}</p>
  const time = drag ?? +at
  const point = points.reduce((a, b) => Math.abs(+a.time - time) <= Math.abs(+b.time - time) ? a : b)
  const date = new Intl.DateTimeFormat(locales[lang], { timeZone: station.timezone, dateStyle: 'medium', timeStyle: 'short' })
  const value = (p: Sample) => `${date.format(p.time)} · ${tideHeight(p.level, station, lang)}`
  const next = readings.extremes.findIndex(p => +p.time > time)
  const pair = next > 0 ? readings.extremes.slice(next - 1, next + 1) : []
  return (
    <section className="mt-8 rounded-2xl bg-sw-navy-deep p-4 text-sw-paper">
      <p>{words(lang, 'predicted')} · {value(point)}</p>
      <TidePlot {...props} at={point.time} />
      <input type="range" className="w-full accent-sw-leaf" aria-label={words(lang, 'local')} aria-valuetext={value(point)}
        min={0} max={points.length - 1} value={points.indexOf(point)} step={1}
        onChange={event => {
          const t = +points[event.currentTarget.valueAsNumber].time
          setSelection({ time: t, from: +at })
          onMove(t)
        }}
      />
      {now !== undefined && <button type="button" className="underline" onClick={() => { setSelection(undefined); onNow(now) }}>{words(lang, 'now')}</button>}
      <ul className="mt-3 text-sm">
        {pair.map(turn => <li key={+turn.time}>{messages[lang][turn.high ? 'High tide' : 'Low tide']} · {value(turn)}</li>)}
      </ul>
      <TideRange station={station} readings={readings} lang={lang}
        time={drag ?? props.selected ?? now} initial={props.selected} />
      <Sky station={station} at={point.time} lang={lang} />
      {!!props.live?.length && <p className="text-sm text-sw-sunrise">● {words(lang, 'provisional')}</p>}
    </section>
  )
}

function Sky({ station, at, lang }: Pick<Props, 'station' | 'at' | 'lang'>) {
  const { timezone, latitude, longitude } = station
  const start = +dayStart(at, timezone)
  const events = useMemo(() => sunEvents(new Date(start), dayStart(new Date(start), timezone, 1),
    { latitudeDeg: latitude, longitudeDeg: longitude }), [start, timezone, latitude, longitude])
  const moon = moonIllumination(at)
  return (
    <div className="mt-3 flex flex-wrap gap-3 text-sm text-sw-steel">
      {events.filter(e => e.kind === 'rise' || e.kind === 'set').map(e => (
        <span key={+e.time}>{messages[lang][e.kind === 'rise' ? 'Sunrise' : 'Sunset']} · {hhmm(e.time, timezone)}</span>
      ))}
      <span>{words(lang, 'moon')} · {words(lang, moon.waxing ? 'waxing' : 'waning')} · {moon.fraction.toLocaleString(locales[lang], { style: 'percent' })}</span>
    </div>
  )
}

type RangeProps = Pick<Props, 'station' | 'lang' | 'readings'> & { time?: number; initial?: number }

export function TideRange({ station, readings, lang, time, initial }: RangeProps) {
  const { computed, strip, fortnight } = useRanking(station, readings, time)
  const swings = fortnight?.kind === 'tide' ? fortnight.swings : undefined
  // Keep both the selected swing and its comparison set in native feet until after ranking.
  const tile = rangeTile(readings.extremes, time, swings, 'feet', locales[lang])
  const next = time === undefined ? -1 : readings.extremes.findIndex(e => +e.time > time)
  const size = next > 0 ? Math.abs(readings.extremes[next].level - readings.extremes[next - 1].level) : undefined
  const caption = size === undefined ? undefined : tile.marked
    ? swings && peakRank(size, swings) === 1 ? 'largestRange' : 'exceptionalRange'
    : readings.extremes[next - 1].low ? 'risingRange' : 'fallingRange'
  return (
    <section className="mt-4 rounded-xl bg-white/5 p-3">
      <h3 className="font-semibold">{words(lang, 'range')} · {size === undefined ? '—' : tideHeight(size, station, lang)}</h3>
      {caption && <p className={tile.marked ? 'text-sw-sunrise' : 'text-sw-steel'}>{words(lang, caption)}</p>}
      {computed && <DailyRanges station={computed} strip={strip} time={time} start={initial ?? time} lang={lang} />}
    </section>
  )
}

function DailyRanges({ station, strip, time, start, lang }: {
  station: BundledStation; strip?: StripTurns; time?: number; start?: number; lang: Lang
}) {
  const outlook = useRangeWeek(station, strip, time, start)
  const { week, extremes, timezone } = outlook
  // RangeOutlook localizes its bars but has an English-only accessible name.
  // Give assistive technology the same daily peaks, in the page's language and units.
  const days = useMemo(() => {
    if (!extremes) return []
    const key = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, dateStyle: 'short' })
    const peaks = new Map<string, number>()
    for (const swing of swingRanges(extremes)) {
      const day = key.format(swing.time)
      peaks.set(day, Math.max(peaks.get(day) ?? 0, swing.range))
    }
    const label = new Intl.DateTimeFormat(locales[lang], { timeZone: timezone, weekday: 'long', month: 'short', day: 'numeric' })
    return Array.from({ length: 7 }, (_, i) => {
      // Sample near midday so an offset change at midnight cannot repeat the previous date.
      const middle = week + (12 + 24 * i) * 3600000
      const size = peaks.get(key.format(middle))
      return { date: label.format(middle), value: size === undefined ? words(lang, 'missingRange') : tideHeight(size, station, lang) }
    })
  }, [week, extremes, timezone, station, lang])
  const feet = inFeet(station)
  const bars = useMemo(() => feet ? extremes : extremes?.map(e => ({ ...e, level: e.level / FEET_PER_METRE })), [feet, extremes])
  if (time === undefined || !days.length) return null
  const selected = new Intl.DateTimeFormat(locales[lang], { timeZone: timezone, weekday: 'long', month: 'short', day: 'numeric' }).format(time)
  return (
    <figure aria-label={words(lang, 'dailyRanges')} className="mt-2">
      <div aria-hidden="true" className="[&>div]:w-full">
        <RangeOutlook {...outlook} extremes={bars} units={feet ? 'feet' : 'meters'} locale={locales[lang]} />
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer">{words(lang, 'dailyRanges')}</summary>
        <ol>
          {days.map(({ date, value }) => (
            <li key={date} aria-current={date === selected ? 'date' : undefined} className="aria-[current=date]:font-bold">
              {date} · {value}
            </li>
          ))}
        </ol>
      </details>
      <figcaption className="text-sm text-sw-steel">{words(lang, 'bars')}</figcaption>
    </figure>
  )
}
