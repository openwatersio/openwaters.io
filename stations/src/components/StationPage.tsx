import { TideChart, inFeet } from './TideChart'
import { words } from '#/lib/words'
import { locales, messages } from '#/lib/messages'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDebouncedCallback } from '@slackwater/react'
import { NearbyMap } from './NearbyMap'
import { LanguageMenu } from './LanguageMenu'
import { SearchBar } from './SearchBar'
import { STRIP_AFTER_HOURS, STRIP_BEFORE_HOURS, StationStrip, drawsLive } from './StationStrip'
import { StationTiles, useMomentStore, type MomentStore } from './StationTiles'
import { DATUM_NOTE, kindLabel, datumLine, liveCredit, provenance, type LiveBy, refinedCredit, refinedRowsNote, requiresBeta, seasonalNote, stationHeading } from '#/lib/copy'
import { compass16, dayLabel, dayStart } from '#/lib/format'
import { enqueueDfo } from '#/lib/dfo-queue'
import { fetchGateCurrent, fetchPortTides } from '#/lib/iwls'
import { dfoLive, stillwellLive, type LiveFetcher } from '#/lib/live-source'
import { STILLWELL_REACH_MS, stillwellGauge } from '#/lib/stillwell'
import { useLiveReadings } from '#/lib/use-live-readings'
import { slackwaterUrl } from '#/lib/links'
import { Breadcrumb } from './Breadcrumb'
import { Schedule, scheduleRows, type ScheduleRow, type Turns } from './Schedule'
import { SlackwaterCta } from './SlackwaterCta'
import { DEFAULT_LANG, languagesFor, localPath, pageUrl, type Lang } from '#/lib/site'
import type { Crumb, NearbyRow } from '#/lib/catalogue-server'
import type { PassGuide } from '#/lib/passes'
import { findEvents, tideExtremes, type Sample } from '#/lib/predict'
import {
  computedReadings, joinInView, publishedReadings, seamFor, spliceReadings, tidyLayer, turnKind, type Published, type Readings, type TurnKind,
} from '#/lib/readings'
import { fetchRefinement, type Refined } from '#/lib/refine'
import { mergeWindows } from '#/lib/chs-window'
import type { BundledStation, ChsStation, Station } from '#/lib/station'
import { instantPath } from '#/routes/instant-url'

/**
 * A CHS-only station's published predictions, bounded by the fetched samples.
 */
export type Curve = Published

/**
 * How far before the page's moment a CHS-only day begins — six hours behind,
 * eighteen ahead. The bounded strip draws whatever window this asked for.
 */
const startOf = (at: Date) => new Date(at.getTime() - 6 * 3600_000)

/**
 * How close to the reader's clock a selection may rest and still count as
 * now, in ms — the distance at which the strip itself stops offering its Now
 * pill. A page resting there keeps its canonical URL.
 */
const NEAR_NOW_MS = 200_000

/**
 * How long the strip must rest before the URL follows it. Dragging reports
 * every frame, and Safari throttles `history.replaceState` past a hundred
 * calls in thirty seconds.
 */
const URL_DEBOUNCE_MS = 500

/** Where a current page sends a reader who doesn't know what its slack times mean. */
/** slackwater.xyz's slack water explainer, tagged with the spot on the page that links to it. */
const slackGuide = (spot: string) => slackwaterUrl('/learn/slack-water/', `station-${spot}`)

interface Props {
  station: Station
  /** The language folder the page is served in; every link it draws stays inside it. */
  lang?: Lang
  /** The reader's clock, or `useLiveNow`'s build-time placeholder until `live`. */
  now: Date
  /** A fixed moment from a shared URL: the strip opens on it. Omit to open on now. */
  selectedAt?: Date
  /** True only on a hydrated client — see `useLiveNow`. */
  live?: boolean
  /**
   * True when the moment a CHS day is fetched for is the one this page will
   * keep.
   *
   * False for a server render and for the first client render of a live page,
   * where `now` is `useLiveNow`'s build-time placeholder and is about to be
   * replaced by the reader's own clock. Merely DRAWING that placeholder is
   * harmless — it is replaced a tick later. GOING AND FETCHING a day for it is
   * not: the request is made once, so it asks DFO for the day the site was
   * built and the page then draws eleven-day-old water under today's date.
   * A CHS instant route sets this from the first render: its moment came from
   * the URL and nothing will replace it.
   */
  settled?: boolean
  /**
   * The gauge's live readings, already in hand — like `fetched`, never from a
   * server render. Without it the page asks DFO itself once it may.
   */
  liveReadings?: Sample[]
  /** The credit lines that came with `liveReadings`, where Stillwell served them. */
  liveAttribution?: string[]
  /** Nearest stations of the same kind. Empty is fine — the section hides. */
  nearby?: NearbyRow[]
  /** The pages above this one, from the kind's index down to the station's place. */
  crumbs?: Crumb[]
  /** A CHS pass's written guide, where one exists — see `passes.ts`. */
  guide?: PassGuide
  /**
   * CHS's day for a computed station, already in hand. A page never gets one
   * from a loader — that would be prerendering it — so in practice this is
   * how a test renders what the reader's browser shows once the fetch lands.
   */
  refined?: Refined
  /**
   * A CHS-only station's day, already in hand — like `refined`, never from a
   * loader, so in practice a test rendering what the browser shows once
   * `ChsGate`'s fetch lands.
   */
  fetched?: Curve
}

/**
 * One station, one moment — the body shared by all four station routes.
 *
 * The canonical and instant routes differ in their loader, canonical link and
 * card, not in what they draw, so the page itself lives here rather than in
 * four near-identical copies that can drift apart.
 *
 * Order is the argument: the strip first, the app, then everything a
 * reader or a crawler goes on to want.
 */
export function StationPage({ station, lang = DEFAULT_LANG, now, selectedAt, live = false, settled = live, nearby = [], crumbs = [], guide, refined: initialRefined, fetched, liveReadings, liveAttribution }: Props) {
  const [curve, setCurve] = useState<Curve | undefined>(fetched)
  const more = useChsWindows(station, curve, setCurve, Boolean(fetched))
  const layer = useRefinement(station, now, settled, initialRefined)
  // The moment the page is about: the shared one, then wherever the reader
  // rests the strip, or undefined while it follows the reader's clock. The
  // 7-day table starts on its day, as the URL does.
  const [about, setAbout] = useState(selectedAt)
  const at = about ?? now
  const anchor = useStripAnchor(station, now, live, about)
  // Cancelling any request to DFO is the reader's answer for the visit: nothing further is asked, live readings included.
  const [stopped, setStopped] = useState(false)
  // Stillwell's credit lines arrive with its readings, and every answer's are kept: the readings an earlier answer brought stay on the strip.
  const [credited, setCredited] = useState<string[]>()
  const onAttribution = useCallback((lines: string[]) => setCredited((had) => creditLines(had, lines)), [])
  const source = liveSource(station, now, { clock: live, stopped, curve, refined: layer.refined, anchor, onAttribution })
  // Whose readings these are follows the station, so it is known for readings handed in as well as ones asked for.
  const liveBy: LiveBy = stillwellGauge(station)
    ? { by: 'stillwell', attribution: liveAttribution ?? credited ?? [], shown: station.source === 'bundled' ? station.attribution : undefined }
    : { by: 'dfo' }
  const asked = useLiveReadings({ source: source?.source, covered: source?.covered, enabled: Boolean(source) && !liveReadings })
  const gauge = liveReadings ?? asked
  const follow = useUrlSync(station, lang, setAbout, live ? now.getTime() : undefined)
  const curveReadings = useMemo(() => curve && publishedReadings(curve), [curve])
  // Where the strip reads, for the tiles under it; it opens on the shared moment.
  const reading = useMomentStore(selectedAt?.getTime())
  // The strip's props, identical in the server render and the first client
  // render — no `now` until the clock is the reader's own, so the HTML claims
  // no present — and the moment a shared link fixed, which both open on. A
  // strip that remounts later opens on whatever the page is about by then.
  const moment = {
    now: live ? now.getTime() : undefined,
    selected: about?.getTime(),
    onMove: (time: number) => {
      follow.onMove(time)
      more.move(time)
    },
    onReading: reading.set,
    onNow: (time: number) => {
      // DFO's day can't reach now from a shared moment on another day. Now
      // is then the station's own page, loaded afresh: its request for
      // today's day starts when that page loads, as the privacy policy says,
      // and the day on screen stays until it does.
      if (curve && !covers(curve.samples, time)) return window.location.assign(localPath(lang, station.path))
      follow.onNow(time)
    },
  }
  const strip = useComputedStrip(station, { now, live, refined: layer.refined, gauge, liveBy, anchor, clock: moment.now })
  const week = useWeek(station, at, layer.refined)
  const chart = curveReadings ?? strip?.readings
  const observed = curveReadings ? gauge : strip?.live
  const note = seasonalNote(station)
  const lead = note?.place === 'lead' ? note : undefined
  return (
    <main className="mx-auto max-w-3xl px-5 pb-24 pt-4 sm:px-6 print:max-w-none print:p-0">
      <StationCrumbs station={station} lang={lang} crumbs={crumbs} />
      <h1 className="mt-8 text-3xl font-semibold tracking-tight text-sw-paper sm:text-5xl print:mt-0 print:text-2xl">
        {lang === 'en' ? stationHeading(station) : station.name}
      </h1>
      <p className="mt-3 text-sw-steel print:mt-1 print:text-sm">
        {station.kind === 'tide' ? messages[lang]['Tide times & tide chart'] : (
          <>Tidal currents &amp; <a href={slackGuide('heading')} className="underline decoration-sw-steel/60 underline-offset-4 hover:text-sw-foam">slack water</a></>
        )}
      </p>
      {/* Above the curve rather than below it: at these stations the annual
          cycle IS the signal, so a reader needs it before reading a high and a
          low, not after. The quieter band renders in `Facts` instead. */}
      {lang !== 'en' && note && <p className="mt-3 text-sw-foam">{words(lang, note.place === 'lead' ? 'major' : 'season')}</p>}
      {lang === 'en' && lead && <p className="mt-3 text-sw-foam">{lead.text}</p>}
      {lang !== 'en' && chart?.kind === 'tide' ? (
        <>
          <TideChart station={station} readings={chart} at={at} lang={lang} live={observed} {...moment} />
          {layer.refined && <p>{words(lang, 'merged')}</p>}
          {!!observed?.length && <p>{liveBy.by === 'dfo' ? words(lang, 'chs') : [words(lang, 'stillwell'), ...liveBy.attribution].join(' · ')}</p>}
          {(more.loading || layer.inFlight) && <p role="status">
            {words(lang, more.loading ? 'loading' : 'fetch')}{' '}
            <button type="button" className="underline" onClick={() => {
              setStopped(true)
              if (more.loading) more.cancel()
              if (layer.inFlight) layer.cancel()
            }}>{words(lang, 'cancel')}</button>
          </p>}
          {more.error && <p role="alert">{words(lang, 'error')} <button type="button" onClick={more.retry}>{words(lang, 'retry')}</button></p>}
        </>
      ) : station.source === 'chs' ? (
        !curveReadings ? (
          <ChsGate lang={lang} station={station} at={at} settled={settled} hours={24} onCurve={setCurve} onStopped={setStopped} />
        ) : (
          // Printed, as the fetched day always was: a CHS-only page has no
          // 7-day table to carry the numbers onto paper instead. Exact colour,
          // because the strip's ink is white on its own dark ground, and a
          // printer that drops backgrounds would leave white on white.
          <div className="mt-8 [-webkit-print-color-adjust:exact] [print-color-adjust:exact]">
            <StationStrip station={station} readings={curveReadings} live={gauge} bounded {...moment} />
            {/* Visible, not only in the strip's spoken reading: these are
                DFO's own published numbers, and once the identity panel has
                given way to the strip it offered, this is the one place on the
                page that says so. A port's line names its datum too, which a
                Canadian page may only do once the curve is on screen. */}
            <p className="mt-3 text-sm text-sw-steel">
              {station.kind === 'tide'
                ? datumLine(station)
                : `Predictions ${provenance(station)}, fetched from DFO by your browser.`}
            </p>
            {more.loading && <p role="status" className="mt-3 text-sm text-sw-steel">Downloading more predictions from the Canadian Hydrographic Service… <button type="button" onClick={() => { setStopped(true); more.cancel() }} className="underline">Cancel</button></p>}
            {more.error && <p role="status" className="mt-3 text-sm text-sw-steel">{more.error} <button type="button" onClick={more.retry} className="underline">Retry</button></p>}
            <div className="print:hidden">
              <StationTiles station={station} readings={curveReadings} moment={reading} initial={selectedAt?.getTime()} />
            </div>
          </div>
        )
      ) : (
        <div className="mt-8 print:hidden">
          {strip && <ComputedStrip station={station} anchor={anchor} strip={strip} moment={moment} reading={reading} initial={selectedAt?.getTime()} />}
          {/* Only while the request is actually in flight, so the page we
              serve says nothing about a fetch that has not started. The words
              are the privacy policy's. A failure says nothing at all: the
              computed curve is still a real prediction, and stays. */}
          {layer.inFlight && (
            <p className="mt-3 text-sm text-sw-steel">
              Your browser is fetching today&rsquo;s predictions directly from the Canadian
              Hydrographic Service. Nothing is sent to us.{' '}
              <button type="button" onClick={() => { setStopped(true); layer.cancel() }} className="underline underline-offset-4 hover:text-sw-foam">
                Cancel
              </button>
            </p>
          )}
        </div>
      )}
      <p className="mt-6 text-sm leading-relaxed text-sw-steel print:mt-2">
        {messages[lang]['Predictions are not observations — conditions vary with weather and river flow.']}{' '}
        <strong className="font-semibold text-sw-foam">{messages[lang]['Not for navigation.']}</strong>
      </p>
      {guide && <Guide guide={guide} />}
      <SlackwaterCta lang={lang} station={station} placement="station-app" />
      {station.source === 'bundled' && week && <WeekTable lang={lang} station={station} week={week.days} rows={week.rows} now={live ? now : undefined} highlightAt={about ?? (live ? now : undefined)} />}
      {lang !== 'en' ? <LocalFacts station={station} lang={lang} marked={!!week?.rows.some(r => r.chs)} loaded={!!curveReadings} /> : <Facts station={station} markedRows={Boolean(week?.rows.some((r) => r.chs))} credit={strip ? strip.credit : drawsLive(gauge, moment.now) ? liveCredit(liveBy) : undefined} />}
      <Nearby station={station} lang={lang} rows={nearby} />
      {/* Paper loses the address bar, so the sheet carries the link back. The
          date waits for the reader's own clock: a served page would otherwise
          print the day the site was built. */}
      <p className="mt-4 hidden text-sm text-sw-steel print:block">
        {pageUrl(lang, station.path)}
        {live && <> · {words(lang, 'printed')} {lang === 'en' ? dayLabel(now, station.timezone) : now.toLocaleDateString(locales[lang], { timeZone: station.timezone })}</>}
      </p>
    </main>
  )
}

/**
 * Every page above the station, each a real page: the kind's index, the
 * country, the subdivision where there is one. `json-ld.ts` emits the same
 * items, plus home and the station itself; the visible trail leaves those two
 * out, since the header links home and the heading names the station.
 */
function StationCrumbs({ station, lang, crumbs }: { station: Station; lang: Lang; crumbs: Crumb[] }) {
  const root = kindIndex(station)
  return <Breadcrumb lang={lang} trail={crumbs.length ? crumbs : [{ ...root, label: messages[lang][kindLabel(station.kind)] }]}>
      <SearchBar lang={lang} initial={station.name} />
      <LanguageMenu lang={lang} path={station.path} available={languagesFor(station.path)} />
    </Breadcrumb>
}

/** The kind's index, as a database path like every crumb; the breadcrumb and Nearby list localize it. */
const kindIndex = (station: Station): Crumb =>
  ({ href: station.kind === 'tide' ? '/tides/' : '/currents/', label: kindLabel(station.kind) })

/** The station-local day `at` falls in, and the ones after it. */
function days(at: Date, timeZone: string, count: number): Date[] {
  return Array.from({ length: count + 1 }, (_, i) => dayStart(at, timeZone, i))
}
const hoursBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 3600_000

function turns(station: BundledStation, from: Date, to: Date): Turns {
  return station.kind === 'tide'
    ? { kind: 'tide', turns: tideExtremes(station, from, hoursBetween(from, to)) }
    : { kind: 'current', events: findEvents(station, from, hoursBetween(from, to)) }
}

/**
 * The week's rows with CHS's day in place of the computed rows it covers.
 *
 * The same day the strip swaps, from the same fetch, joined by the same rule
 * (`seamFor`), so the strip and the table list the same turns: every row
 * inside the hours DFO sent is CHS's, and a computed row stays or goes by
 * `keeps`. A computed row prints its own computed height, unmarked, so the
 * caption's credit stays true; the strip may draw it on the eased curve.
 *
 * The seam comes from DFO's hours alone. The week only chooses which rows to
 * show: a shared moment's week can lie days from the reader's own day, and
 * must not gain rows from outside it.
 */
function refineRows(station: BundledStation, week: Date[], computed: Turns, refined?: Refined) {
  const seam = refined && seamFor(station, refined)
  if (!refined || !seam) return scheduleRows(station, computed)
  const shown = (time: Date) => time >= week[0] && time < week[7]
  const ours: Turns = computed.kind === 'tide'
    ? { kind: 'tide', turns: computed.turns.filter((t) => seam.keeps(turnKind(t), t.time)) }
    : { kind: 'current', events: computed.events.filter((e) => seam.keeps(turnKind(e), e.time)) }
  const chs = scheduleRows(station, tidyLayer(refined))
    .filter((r) => seam.inside(r.time) && shown(r.time))
    .map((r) => ({ ...r, chs: true }))
  return [...scheduleRows(station, ours), ...chs].sort((a, b) => a.time.getTime() - b.time.getTime())
}

/** What `StationPage` hands every strip about the moment: see `moment` there. */
type Moment = {
  now?: number
  selected?: number
  onMove: (time: number) => void
  onNow: (time: number) => void
  onReading: (time: number) => void
}

/**
 * A bundled station's strip: 96 hours behind the station-local start of the
 * day it opens on and 180 ahead, the window the package's own station page
 * loads, computed by `predict.ts`.
 *
 * Where the reader's browser has CHS's day for the station, that day is
 * spliced in over the window it covers, as `refineRows` splices the table,
 * and the credit under Station facts says whose numbers are whose.
 */
function useComputedStrip(
  station: Station,
  { now, live, refined, gauge, liveBy, anchor, clock }: {
    now: Date
    live: boolean
    refined?: Refined
    /** The gauge's live readings. DFO's are drawn only while DFO's own day is on the strip. */
    gauge?: Sample[]
    liveBy: LiveBy
    /** The station-local day the strip's window hangs from: see `useStripAnchor`. */
    anchor: number
    /** The reader's clock as the strip has it, or undefined in a render that claims no present. */
    clock?: number
  },
): { readings: Readings; live?: Sample[]; liveReach?: number; credit?: string } | undefined {
  const bundled = station.source === 'bundled' ? station : undefined
  const tz = station.timezone
  const computed = useMemo(
    () => bundled && computedReadings(bundled, new Date(anchor - STRIP_BEFORE_HOURS * 3600_000), STRIP_BEFORE_HOURS + STRIP_AFTER_HOURS),
    [bundled, anchor],
  )
  const readings = useMemo(
    () => (bundled && computed && refined ? spliceReadings(bundled, computed, refined) : computed),
    [bundled, computed, refined],
  )
  const seam = useMemo(() => bundled && refined && seamFor(bundled, refined), [bundled, refined])
  if (!bundled || !computed || !readings) return undefined
  // One rule: the credit speaks only of what the strip's window shows.
  const view = refined && seam && readings !== computed ? joinInView(seam, computed, readings) : undefined
  const credit = refined && seam && view
    ? refinedCredit(bundled, {
        ...view,
        today: live && !!view.dfo && dayStart(view.dfo.from, tz).getTime() === dayStart(now, tz).getTime(),
        kept: view.kept.map((t) => ({ time: t.time, what: keptName(t.kind) })),
      })
    : undefined
  // DFO's readings are drawn against DFO's own prediction, so only while its day is joined to the strip.
  // Stillwell's are drawn against the computed curve, which is always there.
  const shown = liveBy.by === 'stillwell' || readings !== computed ? gauge : undefined
  const livePart = drawsLive(shown, clock) ? liveCredit(liveBy) : undefined
  return {
    readings,
    live: shown,
    liveReach: liveBy.by === 'stillwell' ? STILLWELL_REACH_MS : undefined,
    credit: [credit, livePart].filter(Boolean).join(' ') || undefined,
  }
}

/** A computed station's strip and tiles, drawn from what `useComputedStrip` worked out. */
function ComputedStrip({ station, anchor, strip, moment, reading, initial }: {
  station: BundledStation
  anchor: number
  strip: { readings: Readings; live?: Sample[]; liveReach?: number }
  moment: Moment
  /** Where the strip reads, and where its server render opened, for the tiles. */
  reading: MomentStore
  initial?: number
}) {
  return (
    <>
      <StationStrip key={anchor} station={station} readings={strip.readings} live={strip.live} liveReach={strip.liveReach} {...moment} />
      <StationTiles station={station} readings={strip.readings} moment={reading} initial={initial} />
    </>
  )
}

/** A computed turn kept inside DFO's hours, named for the credit as the table names it. */
const keptName = (kind: TurnKind) =>
  kind === 'flood' ? 'maximum flood' : kind === 'ebb' ? 'maximum ebb' : kind

/**
 * The station-local midnight a bundled strip's window hangs from.
 *
 * Fixed at the first render, which the server and the hydrating browser
 * share, and kept while the strip can centre the reader's clock. A page
 * following now moves it to the reader's own day once it can't — a page left
 * open, a copy cached long past the build, or Now pressed on a shared moment
 * the window can't reach — and the strip remounts there rather than having
 * its data shifted under it mid-glide.
 *
 * The strip centres nothing closer to an end than half its width, and the
 * widest strip, the page's 720 px column at 18 px an hour, is 40 hours wide.
 */
export function stripAnchor(anchor: number, now: number, today: number, following: boolean): number {
  const reach = (hours: number) => (hours - STRIP_HALF_HOURS) * 3600_000
  const outside = now - anchor > reach(STRIP_AFTER_HOURS) || anchor - now > reach(STRIP_BEFORE_HOURS)
  return following && outside ? today : anchor
}

/** Half the widest strip, in hours: see `stripAnchor`. */
const STRIP_HALF_HOURS = 20

/**
 * The credit lines held so far with a new answer's added, each once and in the
 * order they first came. The same list back when the answer brings nothing
 * new, so nothing redraws.
 */
export function creditLines(had: string[] | undefined, lines: string[]): string[] {
  const all = [...new Set([...(had ?? []), ...lines])]
  return had && all.length === had.length ? had : all
}

/**
 * The station-local start of the day a computed strip's window hangs from: the
 * day the page opened on, moved to today only by `stripAnchor`'s rule. Held by
 * the page, because the strip draws its window from it and the page asks DFO
 * for live readings across that same window.
 */
function useStripAnchor(station: Station, now: Date, live: boolean, about?: Date): number {
  const tz = station.timezone
  const [anchor, setAnchor] = useState(() => dayStart(about ?? now, tz).getTime())
  const next = stripAnchor(anchor, now.getTime(), dayStart(now, tz).getTime(), about === undefined && live)
  if (next !== anchor) setAnchor(next)
  return next
}

/**
 * What the page may ask a gauge for, and whose gauge, or undefined when it
 * may not ask. Only once the clock is the reader's own.
 *
 * A station the catalogue named a gauge for asks Stillwell, across the
 * strip's window. A Canadian port asks DFO: only one DFO has named and has a gauge at,
 * and never after the reader has cancelled a request to DFO. A reading is drawn against DFO's own prediction: on a CHS-only page
 * that is whatever hours the strip holds. On a merged port nothing is asked
 * unless today's CHS day is joined to the strip at now; readings from the days
 * before it are then drawn beside the computed curve the strip shows there.
 */
export function liveSource(
  station: Station,
  now: Date,
  { clock, stopped, curve, refined, anchor, onAttribution = () => {} }: {
    clock: boolean
    stopped: boolean
    curve?: Curve
    refined?: Refined
    anchor: number
    /** Hears the credit lines that come with Stillwell's readings. */
    onAttribution?: (lines: string[]) => void
  },
): { source: LiveFetcher; covered: { from: Date; to: Date }; by: LiveBy['by'] } | undefined {
  if (!clock || station.kind !== 'tide') return undefined
  if (station.source === 'chs') {
    if (stopped || curve?.kind !== 'tide' || !curve.port?.live || !curve.samples.length) return undefined
    return { source: dfoLive(curve.port), covered: { from: curve.samples[0].time, to: curve.samples[curve.samples.length - 1].time }, by: 'dfo' }
  }
  if (station.source !== 'bundled') return undefined
  // The strip's own window, which hangs from its anchor: the day it opened on, which may not reach now at all.
  const covered = { from: new Date(anchor - STRIP_BEFORE_HOURS * 3600_000), to: new Date(anchor + STRIP_AFTER_HOURS * 3600_000) }
  if (now < covered.from || now > covered.to) return undefined
  // Our own service, and no request the reader was shown a Cancel for, so `stopped` does not apply.
  const gauge = stillwellGauge(station)
  if (gauge && station.chartDatum) {
    return { source: stillwellLive({ gauge, tideStation: station.id, chartDatum: station.chartDatum }, onAttribution), covered, by: 'stillwell' }
  }
  if (stopped || refined?.kind !== 'tide' || !refined.port?.live) return undefined
  if (!seamFor(station, refined)?.inside(now)) return undefined
  return { source: dfoLive(refined.port), covered, by: 'dfo' }
}

/**
 * Where the strip resting at `time` puts the page: the instant path away from
 * now, the station's own path at it, and the moment the page is then about.
 */
export function restingPlace(station: Station, time: number, clock: number, lang: Lang = DEFAULT_LANG): { path: string; about?: Date } {
  return Math.abs(time - clock) <= NEAR_NOW_MS
    ? { path: localPath(lang, station.path) }
    : { path: localPath(lang, instantPath(station.path, new Date(time), station.timezone)), about: new Date(time) }
}

/** Whether DFO's samples reach `time`; Now on a CHS-only page loads the station's own page when they don't. */
export const covers = (samples: { time: Date }[], time: number) =>
  samples.length > 0 && time >= samples[0].time.getTime() && time <= samples[samples.length - 1].time.getTime()

/**
 * Keeps the address bar, and the moment the page is about, on where the strip
 * rests, so a copied URL shares what the reader is looking at and the 7-day
 * table starts on the day the URL names.
 *
 * Every move is debounced until the strip rests, and judged against the clock
 * the strip itself calls now — the page's, once live — so a rest the strip
 * offers no Now pill for keeps the canonical path, and a glide back to now
 * lands there however it got there. A page left resting at now keeps
 * following now as the clock runs on, so its URL goes on meaning now. Now
 * follows the clock at once, so a window that can't reach now moves before
 * the strip tries to.
 */
function useUrlSync(station: Station, lang: Lang, setAbout: (about: Date | undefined) => void, now?: number) {
  const clock = useRef(now)
  clock.current = now
  const write = useDebouncedCallback((time: number) => {
    const { path, about } = restingPlace(station, time, clock.current ?? Date.now(), lang)
    setAbout(about)
    if (decodeURI(window.location.pathname) !== path) window.history.replaceState(window.history.state, '', path)
  }, URL_DEBOUNCE_MS)
  const onNow = useCallback((time: number) => {
    setAbout(undefined)
    write(time)
  }, [write, setAbout])
  return { onMove: write, onNow }
}

/**
 * The seven local days from `at` and their rows, for the table and for the
 * Station facts that explain it. Only a bundled station has a table.
 */
function useWeek(station: Station, at: Date, refined?: Refined) {
  const bundled = station.source === 'bundled' ? station : undefined
  const start = dayStart(at, station.timezone).getTime()
  return useMemo(() => {
    if (!bundled) return undefined
    const week = days(at, bundled.timezone, 7)
    return { days: week, rows: refineRows(bundled, week, turns(bundled, week[0], week[7]), refined) }
  }, [bundled, start, refined])
}

/**
 * Seven days of turns, visible rather than tabbed: this is the page's
 * long-tail content, and text a crawler has to toggle for carries less weight.
 * The caption is the dates; what the numbers mean is under Station facts.
 */
function WeekTable({ lang, station, week, rows, now, highlightAt }: { lang: Lang; station: BundledStation; week: Date[]; rows: ScheduleRow[]; now?: Date; highlightAt?: Date }) {
  const tz = station.timezone
  const tide = station.kind === 'tide'
  return (
    <section className="mt-14 print:mt-4">
      <h2 className="text-xl font-semibold text-sw-paper print:text-base">
        {tide ? messages[lang]['Tide times for the next 7 days'] : messages[lang]['Slack water and maximums for the next 7 days']}
      </h2>
      <Schedule
        lang={lang}
        station={station}
        rows={rows}
        days={week}
        now={now}
        highlightAt={highlightAt}
        caption={lang === 'en' ? <>{dayLabel(week[0], tz)} through {dayLabel(week[6], tz)}</>
          : new Intl.DateTimeFormat(locales[lang], { timeZone: tz, dateStyle: 'medium' }).formatRange(week[0], week[6])}
      />
    </section>
  )
}

/**
 * What a reader who came for the numbers wants next: where exactly, against
 * what, in whose time, from whom. A Canadian page names no datum here — see
 * `datumLine` — and no mechanism, see `ChsGate`.
 */
function Facts({ station, credit, markedRows = false }: {
  station: Station
  /** Whether the 7-day table has rows marked CHS, which this section then explains. */
  markedRows?: boolean
  /** Whose numbers the strip is drawing just now, beyond the station's own: CHS's day on it, and the gauge's live readings. */
  credit?: string
}) {
  const bundled = station.source === 'bundled'
  const datum = bundled && station.kind === 'tide' ? datumLine(station) : undefined
  // The band that does not lead the page says it here, beside the datum note,
  // because it is the same kind of fact: what these heights are measured
  // against and how they behave over a year.
  const note = seasonalNote(station)
  const aside = note?.place === 'aside' ? note : undefined
  const position =
    `${Math.abs(station.latitude).toFixed(4)}° ${station.latitude >= 0 ? 'N' : 'S'}, ` +
    `${Math.abs(station.longitude).toFixed(4)}° ${station.longitude >= 0 ? 'E' : 'W'}`
  const where = [station.state, station.country].filter(Boolean).join(', ')
  const reductionSource = bundled && station.reduction && (() => {
    const [reference, bin] = station.reduction.referenceId.replace(/^noaa\//, '').split('@')
    return `NOAA current table reduction from ${reference}${bin ? `, bin ${bin}` : ''}`
  })() || (bundled && station.tideReduction &&
    `NOAA tide offsets from ${station.tideReduction.referenceId.replace(/^noaa\//, '')}`)
  const rows: [string, string | undefined][] = [
    ['Position', position],
    // The table's caption is only its dates; what its times and numbers are
    // read in is said here, once, and it prints with the table.
    ['Time zone', `${station.timezone}. Every time on this page is local to ${station.name}.`],
    ['Datum', datum],
    // The datum is named once, on its own row.
    ['Units', !bundled ? undefined : station.kind === 'tide' ? 'Heights in feet' : 'Speeds in knots'],
    ['Source', reductionSource || (bundled ? (station.kind === 'tide' ? `Harmonic constituents from ${station.publisher || 'the tide database'}` : 'NOAA harmonic constituents') : 'Canadian Hydrographic Service')],
    [station.state ? 'Region' : 'Country', where || undefined],
  ]
  const sourceUrl = bundled
    ? station.kind === 'tide'
      ? 'https://github.com/openwatersio/slackwater-database#sources'
      : 'https://tidesandcurrents.noaa.gov/noaacurrents/'
    : 'https://tides.gc.ca/en/tides-currents-and-water-levels'
  return (
    <section className="mt-14 print:mt-4">
      <h2 className="text-xl font-semibold text-sw-paper print:text-base">Station facts</h2>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm print:mt-1 print:gap-y-0 print:text-xs">
        {rows.map(([k, v]) => v && (
          <div key={k} className="contents">
            <dt className="text-sw-steel">{k}</dt>
            <dd className="text-sw-foam">
              {k === 'Source' ? <a href={sourceUrl} className="underline underline-offset-4 hover:text-sw-paper">{v}</a> : v}
            </dd>
          </div>
        ))}
      </dl>
      {datum && <p className="mt-3 text-sm text-sw-steel/70">{DATUM_NOTE}</p>}
      {bundled && station.kind === 'current' && (
        <p className="mt-3 text-sm text-sw-steel/70">
          <a href={slackGuide('table')} className="underline underline-offset-4 hover:text-sw-foam print:no-underline">
            What slack water is, and why it isn&rsquo;t high or low tide
          </a>
          .
        </p>
      )}
      {/* The strip's credit says nothing of the table, so this is the one place the CHS mark is
          explained. Not print:hidden: the printed table carries the marks. */}
      {bundled && markedRows && (
        <p className="mt-3 text-sm text-sw-steel/70">{refinedRowsNote()}</p>
      )}
      {aside && <p className="mt-3 text-sm text-sw-steel/70">{aside.text}</p>}
      {/* Whose numbers are whose, beside the other credits. It follows the curve: until CHS's day or
          the gauge's readings are on the strip there is nothing to say, and it says only what the
          strip shows. Not printed, since a computed page prints its table, not its strip. */}
      {credit && <p className="mt-3 text-sm text-sw-steel/70 print:hidden">{credit}</p>}
      {bundled && station.attribution && <p className="mt-3 break-words text-sm text-sw-steel/70">{station.attribution}</p>}
      <p className="mt-3 text-sm text-sw-steel print:hidden">
        <a href={slackwaterUrl('/accuracy/', 'station-accuracy')} className="underline underline-offset-4 hover:text-sw-paper">How we check predictions</a>
        {' '}— dated samples and their limits.
      </p>
    </section>
  )
}

/**
 * A Canadian station, named but not predicted — and the request that goes and
 * gets the prediction from DFO.
 *
 * CHS predictions are fetched by each user under DFO's own terms and never
 * re-served, so THE PAGE WE SERVE still ships identity and nothing else: no
 * curve is prerendered, none is proxied through the Worker, and none is stored
 * by us. The moment we fetch it, we are re-serving. What changed is only who
 * starts the clock — the reader's own browser now asks on load rather than
 * waiting for a click, and can stop it while it is in flight.
 *
 * That is a privacy change, not a licensing one, and `src/content/privacy.md`
 * carries it. The request is still the visitor's, still straight to
 * `api-iwls.dfo-mpo.gc.ca`, and still never touches us.
 *
 * The panel describes coverage without naming the app's per-gate mechanism (#44); the curve caption credits the official predictions fetched by the browser.
 */
function waitForRequest(signal: AbortSignal, ms: number) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const abort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')) }
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve() }, ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}

function useChsWindows(station: Station, curve: Curve | undefined, setCurve: (curve: Curve) => void, provided: boolean) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const actions = useRef({ move: (_time: number) => {}, cancel: () => {}, retry: () => {} })
  const ready = Boolean(curve)
  useEffect(() => {
    if (!curve || station.source !== 'chs' || provided) return
    const stop = new AbortController()
    let current = curve
    let busy = false
    let active: 'forward' | 'backward' | undefined
    let cancelled = false
    let failed: 'forward' | 'backward' | undefined
    let firstRequest = true
    const queue: ('forward' | 'backward')[] = ['forward', 'backward', 'forward']
    const signalled: typeof fetch = async (url, options) => {
      await waitForRequest(stop.signal, firstRequest ? 10_000 : 2100)
      firstRequest = false
      return enqueueDfo(() => fetch(url, { ...options, signal: stop.signal }))
    }
    const run = async () => {
      if (busy || cancelled || stop.signal.aborted || !queue.length) return
      busy = true
      const direction = queue.shift()!
      active = direction
      setLoading(true)
      setError(undefined)
      const first = current.samples[0].time.getTime()
      const last = current.samples[current.samples.length - 1].time.getTime()
      const start = new Date(direction === 'forward' ? last : first - 24 * 3600_000)
      try {
        const next: Curve = station.kind === 'tide'
          ? { kind: 'tide', ...(await fetchPortTides(station, start, 24, signalled)) }
          : { kind: 'current', ...(await fetchGateCurrent(station, start, 24, signalled)) }
        if (stop.signal.aborted) return
        current = mergeWindows(current, next)
        setCurve(current)
      } catch (e) {
        if (stop.signal.aborted) return
        failed = direction
        queue.length = 0
        setError(e instanceof Error ? e.message : 'More predictions could not be loaded.')
      } finally {
        busy = false
        active = undefined
        if (!stop.signal.aborted) setLoading(false)
      }
      if (!failed) void run()
    }
    actions.current = {
      move: (time) => {
        if (failed || cancelled || !current.samples.length) return
        const first = current.samples[0].time.getTime()
        const last = current.samples[current.samples.length - 1].time.getTime()
        const direction = time - first < 3 * 3600_000 ? 'backward' : last - time < 3 * 3600_000 ? 'forward' : undefined
        if (direction && direction !== active && !queue.includes(direction)) { queue.unshift(direction); void run() }
      },
      cancel: () => { cancelled = true; queue.length = 0; stop.abort(); setLoading(false) },
      retry: () => { if (failed) { queue.unshift(failed); failed = undefined; void run() } },
    }
    // Leave room in the rolling minute for the initial station and series requests.
    void run()
    return () => stop.abort()
  }, [station, ready, setCurve, provided])
  return { loading, error, move: (time: number) => actions.current.move(time), cancel: () => actions.current.cancel(), retry: () => actions.current.retry() }
}

function ChsGate({
  lang,
  station,
  at: page,
  settled,
  hours,
  onCurve,
  onStopped,
}: {
  lang: Lang
  station: ChsStation
  /** The page's moment: the shared one, or the reader's clock. */
  at: Date
  settled: boolean
  hours: number
  onCurve: (curve: Curve) => void
  /** The reader pressed Cancel, or asked again after it. */
  onStopped: (stopped: boolean) => void
}) {
  // Both false on the server and on the first client render, so the page we
  // SERVE carries no control at all — it is the identity page #43 shipped,
  // byte for byte. A reader with JS off, or one whose hydration failed, is
  // then told nothing untrue: no Cancel button for a request that is not
  // happening, and no sentence in the present tense about a fetch that never
  // started.
  const [stopped, setStopped] = useState(false)
  const [inFlight, setInFlight] = useState(false)
  const [error, setError] = useState<string>()
  // Read at fetch time, deliberately NOT a dependency. The clock is a new
  // moment every tick, and a tick is not a reason to ask DFO for another day.
  const at = useRef(page)
  at.current = page

  useEffect(() => {
    // Not until the clock is the reader's own. Fetching against the build-time
    // placeholder asks for the day the site was built — the request succeeds,
    // the curve draws, every count is green, and the water is weeks old.
    if (!settled || station.derived || stopped) return
    // A derived gate has no CHS current station to ask about — its slack is a
    // reference port's high and low water plus a fixed lag — so it never asks,
    // rather than starting a request that could only fail.
    const moment = at.current
    const stop = new AbortController()
    const signalled: typeof fetch = async (url) => {
      await waitForRequest(stop.signal, 500)
      return enqueueDfo(() => fetch(url, { signal: stop.signal }))
    }
    setInFlight(true)
    // Same posture, two series: a gate's signed velocity from `wcsp1`/`wcdp1`,
    // a port's heights from `wlp`. Both go straight from this browser to DFO.
    const day =
      station.kind === 'tide'
        ? fetchPortTides(station, startOf(moment), hours, signalled).then(
            (c) => ({ kind: 'tide', ...c }) as const,
          )
        : fetchGateCurrent(station, startOf(moment), hours, signalled).then(
            (c) => ({ kind: 'current', ...c }) as const,
          )
    day
      .then(onCurve)
      .catch((e) => {
        // A cancel rejects too. The reader asked for that and does not need to
        // be told it worked.
        if (stop.signal.aborted) return
        // Otherwise the thrown message is the sentence the reader should see:
        // past the resolution tolerance it says there is no station here, and
        // must not be flattened into a generic failure inviting a retry that
        // cannot succeed.
        setError(e instanceof Error ? e.message : 'The predictions could not be loaded.')
        setInFlight(false)
        setStopped(true)
      })
    // Cancelling has to stop the request, not just stop showing it.
    return () => stop.abort()
  }, [settled, stopped, station, hours, onCurve])

  return (
    <section className="mt-10 rounded-lg border border-sw-steel/20 p-6">
      <p className="text-sw-foam">
        {lang !== 'en' ? words(lang, 'based') : <>Predictions for {station.name} are based on Canadian Hydrographic Service data,
        fetched under DFO&rsquo;s own terms.{' '}
        {requiresBeta(station.legacyId ?? station.id)
          ? `${station.name} is available in the Slackwater beta on TestFlight.`
          : 'Slackwater covers this water in the app.'}</>}
      </p>
      {(inFlight || stopped) && (
        <div className="mt-5 print:hidden">
          <button
            type="button"
            onClick={() => {
              setError(undefined)
              setInFlight(false)
              setStopped(!stopped)
              onStopped(!stopped)
            }}
            className="rounded-md border border-sw-leaf/40 px-5 py-3 font-medium text-sw-foam transition hover:border-sw-leaf hover:text-sw-leaf"
          >
            {lang !== 'en' ? words(lang, inFlight ? 'cancel' : 'show') : inFlight ? 'Cancel' : `Show today's ${station.kind === 'tide' ? 'tides' : 'currents'}`}
          </button>
          {/* Present tense only while it is actually in flight. This is the
              reader's browser contacting a third party, and the privacy policy
              says the same thing in the same words. */}
          <p className="mt-3 text-sm text-sw-steel">
            {lang !== 'en' ? words(lang, 'fetch') : <>Your browser {inFlight ? 'is fetching' : 'fetches'} these directly from the
            Canadian Hydrographic Service. Nothing is sent to us.</>}
          </p>
          {error && (
            <p role="alert" className="mt-3 text-sm text-sw-foam">
              {lang === 'en' ? error : words(lang, 'error')}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

/**
 * CHS's day for a computed station that carries a CHS identity, fetched by
 * the reader's browser once its clock is its own.
 *
 * The same posture as `ChsGate`: a plain browser `fetch()` straight to IWLS,
 * never proxied, prerendered or stored, and stoppable while in flight. What
 * differs is what the page has meanwhile. A CHS-only page has nothing to show
 * until DFO answers; this one already shows a computed curve, so a slow or
 * failed request leaves it exactly as served rather than raising an error.
 *
 * One request per page view, for the reader's own day. Every other day on the
 * strip stays computed rather than asking DFO again: IWLS documents
 * caps of 3 requests a second and 30 a minute.
 */
function useRefinement(station: Station, now: Date, settled: boolean, initial?: Refined) {
  const [refined, setRefined] = useState(initial)
  const [inFlight, setInFlight] = useState(false)
  const [stopped, setStopped] = useState(false)
  // Read at fetch time, deliberately NOT a dependency — see `ChsGate`.
  const at = useRef(now)
  at.current = now
  const target = station.source === 'bundled' && station.chs ? station : undefined
  const have = refined !== undefined

  useEffect(() => {
    // Not until the clock is the reader's own: fetching against the build-time
    // placeholder would draw the day the site was built.
    if (!target || !settled || stopped || have) return
    const stop = new AbortController()
    setInFlight(true)
    fetchRefinement(target, at.current, (url) => enqueueDfo(() => fetch(url, { signal: stop.signal })))
      .then(setRefined)
      // The computed curve is already on screen and still true. A failure, a
      // cancel, or a port DFO no longer resolves leaves it there.
      .catch(() => undefined)
      .finally(() => {
        if (!stop.signal.aborted) setInFlight(false)
      })
    return () => {
      stop.abort()
      setInFlight(false)
    }
  }, [target, settled, stopped, have])

  return { refined, inFlight, cancel: () => setStopped(true) }
}

/** The prose a guide renders, styled once for its sections, questions and sources. */
const PROSE =
  'leading-relaxed text-sw-foam [&_a]:underline [&_a]:decoration-sw-steel/40 [&_a]:underline-offset-4 [&_a:hover]:text-sw-paper ' +
  '[&_h2]:mt-12 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-sw-paper [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 ' +
  '[&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mt-2 [&_strong]:font-semibold [&_strong]:text-sw-paper'

/**
 * A pass explained without its predictions: how the water behaves, how slack
 * works there, how people plan the transit, and the questions they ask — each
 * claim sourced, none of it a DFO number. Server-rendered from markdown in
 * `src/content/passes/`, so the page a crawler reads already says it.
 */
function Guide({ guide }: { guide: PassGuide }) {
  return (
    <section className="mt-2">
      <div className={PROSE} dangerouslySetInnerHTML={{ __html: guide.html }} />
      {guide.faq.length > 0 && (
        <>
          <h2 className="mt-12 text-xl font-semibold text-sw-paper">Questions</h2>
          {guide.faq.map((q) => (
            <div key={q.question} className="mt-6">
              <h3 className="font-semibold text-sw-paper">{q.question}</h3>
              <div className={`${PROSE} [&>p:first-child]:mt-2`} dangerouslySetInnerHTML={{ __html: q.html }} />
            </div>
          ))}
        </>
      )}
      {guide.sources && (
        <div className={`${PROSE} text-sm text-sw-steel [&_h2]:text-base`} dangerouslySetInnerHTML={{ __html: guide.sources }} />
      )}
    </section>
  )
}

/**
 * Neighbouring stations, which are the question a reader actually has next:
 * the water at the next headland, not the same water again. Also the only
 * thing linking station pages to each other — without it thousands of them
 * are reachable from the sitemap and nothing else.
 */
function Nearby({ station, lang, rows }: { station: Station; lang: Lang; rows: NearbyRow[] }) {
  if (!rows.length) return null
  const all = localPath(lang, kindIndex(station).href)
  return (
    <section className="mt-14 print:hidden">
      <h2 className="text-xl font-semibold text-sw-paper">{words(lang, 'near')}</h2>
      <ul className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {rows.map((r) => (
          <li key={r.slug} className="flex items-baseline justify-between gap-3">
            <span>
              <a href={localPath(lang, r.path)} className="text-sw-paper/90 underline underline-offset-4 decoration-sw-steel/40 hover:text-sw-leaf">
                {r.name}
              </a>
              {r.region && <span className="ml-2 text-sm text-sw-steel">{r.region}</span>}
            </span>
            <span className="whitespace-nowrap text-sm tabular-nums text-sw-steel">
              {r.nm.toLocaleString(locales[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 })} nm {compass16(r.bearing)}
            </span>
          </li>
        ))}
      </ul>
      <NearbyMap
        station={station}
        rows={rows.map((r) => ({ name: r.name, latitude: r.latitude, longitude: r.longitude, href: localPath(lang, r.path) }))}
      />
      <p className="mt-4">
        <a href={all} className="text-sw-steel underline underline-offset-4 hover:text-sw-paper">
          {lang === 'en' ? <>All {station.kind === 'tide' ? 'tide' : 'current'} stations</> : words(lang, 'all')}
        </a>
      </p>
    </section>
  )
}

function LocalFacts({ station, lang, marked, loaded }: { station: Station; lang: Lang; marked: boolean; loaded: boolean }) {
  const bundled = station.source === 'bundled'
  const source = !bundled ? words(lang, 'chs') : station.tideReduction
    ? words(lang, 'offsets') + ' ' + station.tideReduction.referenceId
    : [words(lang, 'harmonics'), station.publisher].filter(Boolean).join(' · ')
  const format = new Intl.NumberFormat(locales[lang], { minimumFractionDigits: 4, maximumFractionDigits: 4 })
  const rows = [
    [words(lang, 'position'), [station.latitude, station.longitude].map(n => format.format(n) + '°').join(' / ')],
    [words(lang, 'time'), station.timezone],
    [words(lang, 'units'), words(lang, inFeet(station) ? 'feet' : 'metres')],
    [words(lang, 'datum'), bundled ? station.chartDatum : loaded ? words(lang, 'datum') : undefined],
    [words(lang, 'source'), source],
  ]
  return (
    <section className="mt-12 space-y-3 text-sm">
      <h2 className="text-xl font-semibold">{words(lang, 'facts')}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-3">
        {rows.map(([label, value]) => value && <div className="contents" key={label}>
          <dt className="text-sw-steel">{label}</dt><dd>{value}</dd>
        </div>)}
      </dl>
      {(loaded || (bundled && station.chartDatum)) && <p>{words(lang, 'datumNote')}</p>}
      {marked && <p>{words(lang, 'marked')}</p>}
      {bundled && station.attribution && <p>{station.attribution}</p>}
      <a className="underline" href={slackwaterUrl('/accuracy/', 'station-accuracy')}>{words(lang, 'accuracy')}</a>
    </section>
  )
}
