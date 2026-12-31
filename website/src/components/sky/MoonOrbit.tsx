import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  DEFAULT_SUPPORTED_END,
  DEFAULT_SUPPORTED_START,
  moonApsides,
  moonIllumination,
  searchMoonPhases,
  sunPosition,
} from "@openwaters/almanac";
import { moonPath, phaseName } from "./moonPath";
import {
  apsisLabels,
  eclipticLongitudeDeg,
  lastInstant,
  orbitPoint,
  orbitSamples,
  timeAtAngle,
  type OrbitPoint,
} from "./orbitData";
import { orbitUrl, parseOrbitSearch, type OrbitRange } from "./orbitUrl";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const AVERAGE_KM = 384_400;
/** Half the width of the orbit drawing, in thousands of km. */
const HALF = 430;
/** Earth and Moon are drawn this many times their size, relative to the orbit. */
const ENLARGED = 3;
const EARTH_RADIUS = (6371 / 1000) * ENLARGED;
const MOON_RADIUS = (1737.4 / 1000) * ENLARGED;
const DEG = Math.PI / 180;

const km = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "numeric",
});
const shortDay = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});
const local = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const utc = (time: number) =>
  `${day.format(time)}, ${new Date(time).toISOString().slice(11, 16)} UTC`;
const pagePath = (range: OrbitRange) => {
  const url = new URL(orbitUrl(range));
  return url.pathname + url.search;
};

interface OrbitEvent {
  time: number;
  label: string;
  distanceKm: number;
  apsis?: "perigee" | "apogee";
}

function eventsIn({ from, to }: OrbitRange): OrbitEvent[] {
  return [
    ...moonApsides(from, to).map(({ time, kind, distanceKm }) => ({
      time: time.getTime(),
      label: kind === "perigee" ? "Perigee" : "Apogee",
      distanceKm,
      apsis: kind,
    })),
    ...searchMoonPhases(from, to)
      .filter(({ phase }) => phase === "new" || phase === "full")
      .map(({ time, phase }) => ({
        time: time.getTime(),
        label: phase === "new" ? "New moon" : "Full moon",
        distanceKm: orbitPoint(time.getTime()).distanceKm,
      })),
  ].sort((a, b) => a.time - b.time);
}

/** Labels are sized in screen pixels, so they stay readable on a phone. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry!.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

interface DrawingProps {
  samples: OrbitPoint[];
  apsides: OrbitEvent[];
  /** Whether there is room to name every perigee and apogee. */
  labelled: boolean;
  moon: OrbitPoint;
  onTime: (time: number) => void;
}

function OrbitDrawing({
  samples,
  apsides,
  labelled,
  moon,
  onTime,
}: DrawingProps) {
  const [ref, width] = useWidth();
  const px = width ? (HALF * 2) / width : 1;
  const at = new Date(moon.time);
  const sun = sunPosition(at);
  const sunAngle = eclipticLongitudeDeg(sun.raDeg, sun.decDeg, at) * DEG;
  const toward = (radius: number) =>
    [radius * Math.cos(sunAngle), -radius * Math.sin(sunAngle)] as const;
  const path = useMemo(
    () =>
      samples
        .map(({ x, y }, i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`)
        .join(""),
    [samples],
  );
  const pick = (event: ReactPointerEvent<SVGElement>, maxDays?: number) => {
    const box = ref.current!.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    onTime(timeAtAngle(samples, Math.atan2(-y, x) / DEG, moon.time, maxDays));
  };
  const [sunX, sunY] = toward(EARTH_RADIUS + 30 * px);
  const [startX, startY] = toward(EARTH_RADIUS + 6 * px);
  const [textX, textY] = toward(EARTH_RADIUS + 44 * px);
  // Opposite the Sun, so the arrow never crosses it.
  const [earthX, earthY] = toward(-EARTH_RADIUS - 22 * px);
  // Labels of dots closer than 150 screen pixels could touch.
  const labels = labelled ? apsisLabels(apsides, 150 * px) : [];

  return (
    <div
      ref={ref}
      className="bg-well mx-auto aspect-square w-full max-w-2xl rounded-xl"
    >
      <svg
        viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`}
        className="block size-full"
        role="img"
        aria-label={`The Moon's path around the Earth, seen from the north. On ${utc(moon.time)} the Moon is ${km.format(moon.distanceKm)} km away.`}
        onClick={(event) =>
          pick(event as unknown as ReactPointerEvent<SVGElement>)
        }
      >
        <circle
          r={AVERAGE_KM / 1000}
          fill="none"
          className="stroke-fg/35"
          strokeDasharray="4 6"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={path}
          fill="none"
          className="stroke-fg/80"
          strokeWidth={labelled ? 2 : 1}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={startX}
          y1={startY}
          x2={sunX}
          y2={sunY}
          className="stroke-fg/50"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={`M0 0L${-9 * px} ${-5 * px}V${5 * px}Z`}
          className="fill-fg/60"
          transform={`translate(${sunX} ${sunY}) rotate(${-sunAngle / DEG})`}
        />
        <text
          x={textX}
          y={textY}
          fontSize={12 * px}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-fg-muted"
        >
          Sun
        </text>
        <circle r={EARTH_RADIUS} className="fill-accent" />
        <text
          x={earthX}
          y={earthY}
          fontSize={12 * px}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-fg-muted"
        >
          Earth
        </text>
        {apsides.map((event) => {
          const { x, y } = orbitPoint(event.time);
          return (
            <circle
              key={event.time}
              cx={x}
              cy={y}
              r={5 * px}
              className={
                event.apsis === "perigee" ? "fill-highlight" : "fill-accent"
              }
            />
          );
        })}
        {labels.map(({ events, x, y }) => {
          // Text sits inside the orbit, clear of the Moon's ring. It needs more
          // room at the top and bottom, where its lines point at the orbit.
          const radius = Math.hypot(x, y);
          const inward = 1 - ((18 + (18 * Math.abs(y)) / radius) * px) / radius;
          const side = x / radius;
          // Extra lines grow away from the orbit: up from the bottom, down from
          // the top.
          const rise = (events.length - 1) * 8 * (1 + y / radius);
          return (
            <text
              key={events[0]!.time}
              x={x * inward}
              y={y * inward - (3 + rise) * px}
              fontSize={13 * px}
              textAnchor={side > 0.5 ? "end" : side < -0.5 ? "start" : "middle"}
              className="fill-fg"
            >
              <tspan className="font-semibold">
                {events[0]!.label}
                {events.length > 1 && "s"}
              </tspan>
              {events.map((event) => (
                <tspan
                  key={event.time}
                  x={x * inward}
                  dy={16 * px}
                  className="fill-fg-muted tabular-nums"
                >
                  {km.format(event.distanceKm)} km
                </tspan>
              ))}
            </text>
          );
        })}
        <circle cx={moon.x} cy={moon.y} r={MOON_RADIUS} fill="#f4f4ef" />
        <circle
          cx={moon.x}
          cy={moon.y}
          r={11 * px}
          fill="none"
          stroke="#f4f4ef"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        {/* Only this handle takes over touch, so the page still scrolls
            when a finger lands elsewhere on the drawing. */}
        <circle
          data-moon-handle
          cx={moon.x}
          cy={moon.y}
          r={24 * px}
          fill="transparent"
          className="cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(event) =>
            event.currentTarget.setPointerCapture(event.pointerId)
          }
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId))
              pick(event, 14);
          }}
          onClick={(event) => event.stopPropagation()}
        />
      </svg>
    </div>
  );
}

const CHART = { height: 200, left: 58, right: 16, top: 26, bottom: 28 };
const NEAR_KM = 352_000;
const FAR_KM = 411_000;

function DistanceChart({
  samples,
  apsides,
  labelled,
  moon,
  onTime,
}: DrawingProps) {
  const [ref, width] = useWidth();
  const start = samples[0]!.time;
  const end = samples.at(-1)!.time;
  const inner = Math.max(1, width - CHART.left - CHART.right);
  const bottom = CHART.height - CHART.bottom;
  const x = (time: number) =>
    CHART.left + ((time - start) / Math.max(1, end - start)) * inner;
  const y = (distance: number) =>
    bottom - ((distance - NEAR_KM) / (FAR_KM - NEAR_KM)) * (bottom - CHART.top);
  const ticks = Math.max(2, Math.min(6, Math.floor(inner / 95)));
  const pick = (event: ReactPointerEvent<SVGSVGElement>) => {
    const offset =
      event.clientX -
      event.currentTarget.getBoundingClientRect().left -
      CHART.left;
    onTime(start + Math.min(1, Math.max(0, offset / inner)) * (end - start));
  };
  return (
    <div ref={ref} className="bg-well w-full rounded-xl">
      {width > 0 && (
        <svg
          width={width}
          height={CHART.height}
          className="block cursor-ew-resize touch-pan-y"
          role="img"
          aria-label={`Distance to the Moon from ${utc(start)} to ${utc(end)}`}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            pick(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId))
              pick(event);
          }}
        >
          {[360_000, 380_000, 400_000].map((distance) => (
            <g key={distance}>
              <line
                x1={CHART.left}
                x2={width - CHART.right}
                y1={y(distance)}
                y2={y(distance)}
                className="stroke-line-strong"
              />
              <text
                x={CHART.left - 8}
                y={y(distance)}
                fontSize="12"
                textAnchor="end"
                dominantBaseline="central"
                className="fill-fg-muted tabular-nums"
              >
                {km.format(distance)}
              </text>
            </g>
          ))}
          {Array.from({ length: ticks }, (_, i) => {
            const time = start + ((end - start) * i) / (ticks - 1);
            return (
              <text
                key={i}
                x={x(time)}
                y={CHART.height - 9}
                fontSize="12"
                textAnchor={
                  i === 0 ? "start" : i === ticks - 1 ? "end" : "middle"
                }
                className="fill-fg-muted"
              >
                {end - start < ticks * DAY_MS
                  ? new Date(time).toISOString().slice(11, 16)
                  : shortDay.format(time)}
              </text>
            );
          })}
          <polyline
            points={samples
              .map(
                (s) => `${x(s.time).toFixed(1)},${y(s.distanceKm).toFixed(1)}`,
              )
              .join(" ")}
            fill="none"
            className="stroke-fg/80"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line
            x1={x(moon.time)}
            x2={x(moon.time)}
            y1={CHART.top - 14}
            y2={bottom}
            className="stroke-fg/60"
          />
          {apsides.map((event) => (
            <g key={event.time}>
              <circle
                cx={x(event.time)}
                cy={y(event.distanceKm)}
                r="4.5"
                className={
                  event.apsis === "perigee" ? "fill-highlight" : "fill-accent"
                }
              />
              {labelled && (
                <text
                  x={Math.min(
                    width - CHART.right - 24,
                    Math.max(CHART.left + 24, x(event.time)),
                  )}
                  y={y(event.distanceKm) - 13}
                  fontSize="12"
                  textAnchor="middle"
                  strokeWidth="5"
                  className="fill-fg stroke-well [paint-order:stroke]"
                >
                  {event.label}
                </text>
              )}
            </g>
          ))}
          <circle
            cx={x(moon.time)}
            cy={y(moon.distanceKm)}
            r="7"
            fill="#f4f4ef"
            className="stroke-well"
            strokeWidth="2"
          />
        </svg>
      )}
    </div>
  );
}

function shifted({ from, to }: OrbitRange, direction: 1 | -1) {
  const span = (to.getTime() - from.getTime()) * direction;
  const range = {
    from: new Date(from.getTime() + span),
    to: new Date(to.getTime() + span),
  };
  if (
    range.from.getTime() < DEFAULT_SUPPORTED_START ||
    range.to.getTime() > DEFAULT_SUPPORTED_END
  )
    return;
  return pagePath(range);
}

function Orbit({ range, now }: { range: OrbitRange; now: number }) {
  const start = range.from.getTime();
  const end = lastInstant(range);
  const [time, setTimeState] = useState(
    range.at?.getTime() ?? (now >= start && now <= end ? now : start),
  );
  const [copied, setCopied] = useState("");
  const setTime = (value: number) => {
    setTimeState(Math.min(end, Math.max(start, Math.round(value))));
    setCopied("");
  };
  const samples = useMemo(() => orbitSamples(range), [range]);
  const events = useMemo(() => eventsIn(range), [range]);
  const apsides = events.filter((event) => event.apsis);
  const labelled = apsides.length <= 3;
  const moon = orbitPoint(time);
  const { fraction, waxing, phase } = moonIllumination(new Date(time));
  const difference = moon.distanceKm - AVERAGE_KM;
  const apsis = apsides.find((e) => Math.abs(e.time - time) < HOUR_MS / 2);
  const link = orbitUrl({ ...range, at: new Date(time) });
  // Hourly for a month, and finer for a range too short for that.
  const step =
    end - start > 60 * DAY_MS
      ? 6 * HOUR_MS
      : Math.max(
          1000,
          Math.min(HOUR_MS, Math.floor((end - start) / 100_000) * 1000),
        );
  const earlier = shifted(range, -1);
  const later = shifted(range, 1);
  const drawing = { samples, apsides, labelled, moon, onTime: setTime };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">
          {day.format(range.from)} to {day.format(range.to)}
        </p>
        <nav aria-label="Other dates" className="flex flex-wrap gap-2">
          {earlier && (
            <a className="btn btn-sm btn-secondary" href={earlier}>
              Earlier
            </a>
          )}
          {later && (
            <a className="btn btn-sm btn-secondary" href={later}>
              Later
            </a>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-5">
        <svg
          viewBox="0 0 80 80"
          className="size-20 shrink-0"
          role="img"
          aria-label={`${phaseName(phase)}, ${Math.round(fraction * 100)}% lit`}
        >
          <circle cx="40" cy="40" r="36" fill="#1e293b" />
          <path d={moonPath(40, 40, 36, fraction, waxing)} fill="#f4f4ef" />
        </svg>
        <div>
          <p className="text-fg-strong text-3xl font-semibold tabular-nums sm:text-4xl">
            {km.format(moon.distanceKm)} km
          </p>
          <p className="text-fg-muted">
            {apsis && (
              <span className="text-highlight font-medium">
                {apsis.label}.{" "}
              </span>
            )}
            {km.format(Math.abs(difference))} km{" "}
            {difference < 0 ? "closer" : "farther"} than average
          </p>
          <p className="text-sm tabular-nums">
            <time dateTime={new Date(time).toISOString()}>{utc(time)}</time>
          </p>
          <p className="text-fg-muted text-sm">
            {local.format(time)} your time · {phaseName(phase)}
          </p>
        </div>
      </div>

      <OrbitDrawing {...drawing} />

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Distance to the Moon, in km</h2>
        <DistanceChart {...drawing} />
        <input
          type="range"
          aria-label="Time"
          aria-valuetext={`${utc(time)}, ${km.format(moon.distanceKm)} km`}
          min={start}
          max={end}
          step={step}
          value={time}
          onChange={(event) => setTime(Number(event.target.value))}
          className="accent-accent block w-full"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied("Link copied");
            } catch {
              setCopied(link);
            }
          }}
        >
          Copy link to this moment
        </button>
        <span role="status" className="text-fg-muted text-sm break-all">
          {copied}
        </span>
      </div>

      <details open={events.length <= 10}>
        <summary className="text-accent cursor-pointer font-medium">
          Perigees, apogees, and new and full moons
        </summary>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-fg-muted">
            <tr>
              <th className="py-2 pr-3 font-medium">Event</th>
              <th className="py-2 pr-3 font-medium">Time (UTC)</th>
              <th className="py-2 text-right font-medium">Distance</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.time} className="border-t">
                <td className="py-2 pr-3">
                  <button
                    type="button"
                    className="text-accent hover:text-accent-hover cursor-pointer font-medium"
                    onClick={() => setTime(event.time)}
                  >
                    {event.label}
                  </button>
                </td>
                <td className="py-2 pr-3 tabular-nums">
                  {utc(event.time).replace(" UTC", "")}
                </td>
                <td className="py-2 text-right whitespace-nowrap tabular-nums">
                  {km.format(event.distanceKm)} km
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export default function MoonOrbit() {
  const [now] = useState(() => new Date());
  const parsed = useMemo(
    () => parseOrbitSearch(window.location.search, now),
    [now],
  );
  if (!parsed.ok)
    return (
      <div role="alert" className="border-alert rounded-xl border p-5">
        <p className="font-medium">{parsed.message}</p>
        <p className="mt-2">
          <a href="/sky/moon/orbit/">See the Moon’s orbit now</a>
        </p>
      </div>
    );
  return <Orbit range={parsed.range} now={now.getTime()} />;
}
