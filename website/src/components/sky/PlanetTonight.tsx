import { useMemo, useState } from "react";
import { planetAltAz, planetIllumination } from "@openwaters/almanac";
import { DateTime } from "../DateTime";
import { zonedDayKey } from "./time";
import { cn } from "../../utils/cn";
import {
  LocationPicker,
  PLACES,
  toObserver,
  useLocation,
} from "./LocationPicker";
import {
  FIRST_EVENING,
  LAST_EVENING,
  PLANETS,
  planetNight,
  paradeTimes,
} from "./planetData";

const clock = { hour: "2-digit", minute: "2-digit" } as const;
const y = (altitude: number) => 260 - altitude * 2.3;
const localDate = (tz: string) => zonedDayKey(tz, new Date());

const EXAMPLES: Record<string, string> = {
  "America/Vancouver": "2026-02-28",
  "Europe/Oslo": "2026-02-28",
  "Australia/Sydney": "2026-08-11",
};

export default function PlanetTonight() {
  const [place, setPlace] = useLocation();
  const [date, setDate] = useState(() => localDate(place.tz));
  const [minimum, setMinimum] = useState(4);
  const [sunAltitude, setSunAltitude] = useState(-6);
  const [selected, setSelected] = useState<number>();
  const [cursor, setCursor] = useState<Date>();
  function resetCursor() {
    setCursor(undefined);
    setSelected(undefined);
  }
  const night = useMemo(() => {
    try {
      return {
        data: planetNight(date, place),
        error: "",
      };
    } catch (error) {
      return {
        data: null,
        error:
          error instanceof RangeError
            ? error.message
            : "Couldn’t calculate this night. Try another date or location.",
      };
    }
  }, [date, place]);
  const data = night.data;
  const parades = useMemo(
    () => data?.parades(minimum, sunAltitude) ?? [],
    [data, minimum, sunAltitude],
  );
  const example = PLACES.includes(place) ? EXAMPLES[place.tz] : undefined;
  const span = data ? data.end.getTime() - data.start.getTime() : 0;
  const time =
    data &&
    (cursor ??
      parades[0]?.representativeTime ??
      new Date(data.start.getTime() + span * 0.35));
  const progress =
    data && time ? (time.getTime() - data.start.getTime()) / span : 0;
  const active = parades.find(
    (p) => time && time >= p.startUtc && time < p.endUtc,
  );
  const selectedIndex =
    selected ??
    (active ? PLANETS.findIndex((p) => p.id === active.planets[0]!.planet) : 2);
  const planet = PLANETS[selectedIndex]!;
  const position = time && planetAltAz(planet.id, time, toObserver(place));
  const illumination = time && planetIllumination(planet.id, time);
  return (
    <div className="space-y-5">
      <LocationPicker
        place={place}
        onChange={(p) => {
          setPlace(p);
          resetCursor();
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex flex-wrap items-center gap-3 font-medium">
          Evening date
          <input
            type="date"
            min={FIRST_EVENING}
            max={LAST_EVENING}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              resetCursor();
            }}
            className="bg-canvas rounded-lg border px-3 py-2"
          />
        </label>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setDate(localDate(place.tz));
            resetCursor();
          }}
        >
          Today
        </button>
        {example && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setDate(example);
              setMinimum(6);
              setSunAltitude(-6);
              resetCursor();
            }}
          >
            Try six on{" "}
            {new Date(example).toLocaleDateString(undefined, {
              timeZone: "UTC",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </button>
        )}
      </div>
      <fieldset className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <legend className="mb-2 text-lg font-semibold">Planet parades</legend>
        <label className="flex flex-wrap items-center gap-2">
          At least
          <select
            className="bg-canvas rounded-lg border px-3 py-2"
            value={minimum}
            onChange={(e) => {
              setMinimum(Number(e.target.value));
              resetCursor();
            }}
          >
            {[3, 4, 5, 6, 7].map((count) => (
              <option key={count} value={count}>
                {count} planets
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-wrap items-center gap-2">
          Sun below
          <select
            className="bg-canvas rounded-lg border px-3 py-2"
            value={sunAltitude}
            onChange={(e) => {
              setSunAltitude(Number(e.target.value));
              resetCursor();
            }}
          >
            <option value={-6}>−6° · Civil twilight</option>
            <option value={-12}>−12° · Nautical twilight</option>
            <option value={-18}>−18° · Astronomical twilight</option>
          </select>
        </label>
      </fieldset>
      <p role="status" aria-atomic="true" className="text-fg-muted text-sm">
        {data && (
          <>
            <span className="sr-only">
              {place.label}, {date}.{" "}
            </span>
            {parades.length === 0 ? (
              "No matching parade on this night. Try a different date or fewer planets."
            ) : (
              <>
                {parades.length === 1
                  ? "One window"
                  : parades.length + " windows"}{" "}
                in local time. Choose a window to jump to its highest planet
                count.
              </>
            )}
          </>
        )}
      </p>
      {night.error && <p role="alert">{night.error}</p>}
      {data && time && position && illumination && (
        <>
          {data.polar && <p className="text-fg-muted">{data.polar}</p>}
          {parades.length > 0 && (
            <div
              role="group"
              aria-label="Parade windows"
              className="flex flex-wrap gap-2"
            >
              {parades.map((p) => (
                <button
                  type="button"
                  key={p.startUtc.getTime()}
                  aria-pressed={p === active}
                  className={cn(
                    "btn btn-sm max-w-full whitespace-normal tabular-nums",
                    p === active ? "btn-primary" : "btn-secondary",
                  )}
                  onClick={() => {
                    setCursor(p.representativeTime);
                    setSelected(undefined);
                  }}
                >
                  {paradeTimes(p, place.tz)}
                </button>
              ))}
            </div>
          )}
          <div className="border-line overflow-hidden rounded-xl border">
            <svg
              viewBox="0 0 760 340"
              role="img"
              aria-label="Planet altitude through the night. Select a planet below for its position and rise and set times."
              className="block w-full"
            >
              {data.bands.map(({ from, to, stage }) => (
                <rect
                  key={from}
                  x={55 + (680 * from * 3_600_000) / span}
                  y="20"
                  width={(680 * (to - from) * 3_600_000) / span}
                  height="280"
                  fill={
                    ["#547893", "#344654", "#202d44", "#151e34", "#0b1220"][
                      stage
                    ]
                  }
                />
              ))}
              {parades.map((p) => {
                const x =
                  55 +
                  (680 * (p.startUtc.getTime() - data.start.getTime())) / span;
                const width =
                  (680 * (p.endUtc.getTime() - p.startUtc.getTime())) / span;
                return (
                  <g key={p.startUtc.getTime()} className="fill-highlight">
                    <rect
                      x={x}
                      y="20"
                      width={width}
                      height="280"
                      opacity={p === active ? 0.15 : 0.07}
                    />
                    <rect x={x} y="20" width={width} height="5" />
                  </g>
                );
              })}
              {[0, 30, 60, 90].map((a) => (
                <g key={a}>
                  <line
                    x1="55"
                    x2="735"
                    y1={y(a)}
                    y2={y(a)}
                    stroke="white"
                    strokeOpacity={a === 0 ? 0.5 : 0.12}
                  />
                  <text
                    x="45"
                    y={y(a) + 5}
                    textAnchor="end"
                    fill="#c4c8d0"
                    fontSize="14"
                  >
                    {a}°
                  </text>
                </g>
              ))}
              {PLANETS.map((p, index) => (
                <path
                  key={p.id}
                  d={data.samples
                    .map(
                      (s, i) =>
                        `${i ? "L" : "M"}${55 + (i * 680) / 144},${y(Math.max(-17, s.altitudes[index]!))}`,
                    )
                    .join(" ")}
                  fill="none"
                  stroke={p.color}
                  strokeWidth={selectedIndex === index ? 3 : 1.5}
                  opacity={selectedIndex === index ? 1 : 0.45}
                />
              ))}
              <line
                x1={55 + progress * 680}
                x2={55 + progress * 680}
                y1="20"
                y2="300"
                stroke="white"
                strokeDasharray="4 5"
                opacity=".65"
              />
              <circle
                cx={55 + progress * 680}
                cy={y(Math.max(-17, position.altDeg))}
                r="5"
                fill={planet.color}
              />
              <text x="55" y="326" fill="#c4c8d0" fontSize="14">
                {data.start.toLocaleTimeString([], {
                  timeZone: place.tz,
                  ...clock,
                })}
              </text>
              <text
                x="735"
                y="326"
                textAnchor="end"
                fill="#c4c8d0"
                fontSize="14"
              >
                {data.end.toLocaleTimeString([], {
                  timeZone: place.tz,
                  ...clock,
                })}
              </text>
            </svg>
          </div>
          <label className="block space-y-2">
            <span className="font-semibold">
              <DateTime
                datetime={time}
                timeZone={place.tz}
                month="short"
                day="numeric"
                {...clock}
                timeZoneName="short"
              />
            </span>
            <input
              type="range"
              min="0"
              max="100"
              step="0.1"
              value={progress * 100}
              onChange={(e) => {
                setSelected(selectedIndex);
                setCursor(
                  new Date(
                    data.start.getTime() +
                      (span * Number(e.target.value)) / 100,
                  ),
                );
              }}
              aria-label="Time through the night"
              aria-valuetext={time.toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                ...clock,
                timeZoneName: "short",
                timeZone: place.tz,
              })}
              className="accent-accent block w-full"
            />
          </label>
          {active && (
            <p>
              <span className="font-semibold">
                {active.planets.length} planets at{" "}
                <DateTime
                  datetime={active.representativeTime}
                  timeZone={place.tz}
                  month="short"
                  day="numeric"
                  {...clock}
                  timeZoneName="short"
                />
              </span>
              {" · "}
              {active.planets
                .map((p) => PLANETS.find((item) => item.id === p.planet)!.name)
                .join(", ")}
            </p>
          )}
          <p className="text-fg-muted text-sm">
            Gold bands mark parades. The horizontal line marks the horizon. The
            sky darkens with twilight. The chart clips tracks below −17°.
            Planets can rise or set during a parade. Uranus is hard to see
            without optical aid, and Neptune needs binoculars or a telescope.
          </p>
          <div className="flex flex-wrap gap-2">
            {PLANETS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={selectedIndex === i}
                onClick={() => setSelected(i)}
                className={
                  selectedIndex === i ? "btn btn-primary" : "btn btn-secondary"
                }
              >
                <svg width="10" height="10" aria-hidden="true">
                  <circle cx="5" cy="5" r="4" fill={p.color} />
                </svg>
                {p.name}
              </button>
            ))}
          </div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <dt className="text-fg-muted">{planet.name} altitude</dt>
              <dd>
                {Math.round(position.altDeg)}°{" "}
                {position.altDeg < 0 && "(below horizon)"}
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">Direction</dt>
              <dd>
                {
                  ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
                    Math.round(position.azDeg / 45) % 8
                  ]
                }{" "}
                · {Math.round(position.azDeg)}°
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">Approx. magnitude</dt>
              <dd>{illumination.magnitude.toFixed(1)}</dd>
            </div>
            <div>
              <dt className="text-fg-muted">Rise / set in this window</dt>
              <dd>
                {(["rise", "set"] as const).map((kind, i) => {
                  const event = data.events[selectedIndex]!.find(
                    (e) => e.kind === kind,
                  );
                  return (
                    <span key={kind}>
                      {i > 0 && " / "}
                      {event ? (
                        <DateTime
                          datetime={event.time}
                          timeZone={place.tz}
                          {...clock}
                        />
                      ) : (
                        "—"
                      )}
                    </span>
                  );
                })}
              </dd>
            </div>
          </dl>
        </>
      )}
    </div>
  );
}
