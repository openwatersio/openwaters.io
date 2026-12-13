import { useEffect, useState } from "react";
import { planetHeliocentricAlignment, type Planet } from "@openwaters/almanac";
import { cn } from "../../utils/cn";
import {
  alignmentSector,
  solarSystemPositions,
  SOLAR_GROUPS,
  SOLAR_PLANETS,
} from "./solarSystemData";

const START = Date.UTC(2026, 0, 1);
const END = Date.UTC(2056, 0, 1);
const DAY_MS = 86400000;
const DAYS = (END - START) / DAY_MS;
const dateLabel = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "numeric",
});

function Marker({ planet }: { planet: (typeof SOLAR_PLANETS)[number] }) {
  return (
    <>
      <circle r="16" fill={planet.color} />
      <text
        textAnchor="middle"
        y="6"
        className="fill-canvas font-semibold"
        fontSize={planet.label.length === 1 ? 19 : 15}
      >
        {planet.label}
      </text>
    </>
  );
}

function spreadLabel(degrees: number) {
  return degrees > 0 && degrees < 0.05 ? "<0.1°" : degrees.toFixed(1) + "°";
}

export default function SolarSystem() {
  const [selected, setSelected] = useState<Planet[]>(SOLAR_GROUPS[0].planets);
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  function selectPlanets(planets: Planet[], at: Date) {
    setSelected(planets);
    const angle = planetHeliocentricAlignment(planets, at).spreadDeg;
    setAnnouncement(
      `${spreadLabel(angle)} across ${planets.length} ${planets.length === 1 ? "planet" : "planets"}`,
    );
  }
  useEffect(() => {
    if (!playing) return;
    let frame = 0,
      previous: number | undefined;
    const step = (now: number) => {
      if (previous !== undefined) {
        const elapsed = Math.min(now - previous, 100);
        setDay((value) => (value + (elapsed * 365.25) / 10000) % DAYS);
      }
      previous = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const time = new Date(START + day * DAY_MS);
  const positions = solarSystemPositions(time);
  const arc = planetHeliocentricAlignment(selected, time);
  const spread = spreadLabel(arc.spreadDeg);
  const instant = `${dateLabel.format(time)} · ${time.toISOString().slice(11, 16)} UTC`;
  const names = positions
    .filter((p) => selected.includes(p.id))
    .map((p) => p.name);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="sr-only" role="status" aria-atomic="true">
          {announcement}
        </span>
        <p className="flex items-baseline gap-2">
          <span className="text-highlight text-3xl font-semibold tabular-nums">
            {spread}
          </span>
          <span className="text-fg-muted">
            {selected.length === 1
              ? "for one planet"
              : `across ${selected.length} planets`}
          </span>
        </p>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Jump to a grouping"
        >
          {SOLAR_GROUPS.map((group) => (
            <button
              key={group.time}
              type="button"
              className="btn btn-sm btn-secondary flex-col gap-0 sm:flex-row sm:gap-2"
              onClick={() => {
                setPlaying(false);
                selectPlanets(group.planets, new Date(group.time));
                setDay((group.time - START) / DAY_MS);
              }}
            >
              {group.label}
              <span className="text-accent">
                {dateLabel.format(group.time)}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="space-y-3">
          <svg
            viewBox="-345 -345 690 690"
            role="img"
            aria-label={`Viewed from above the Sun on ${instant}. The arc containing ${names.join(", ")} spans ${spread} in ecliptic longitude. Orbit spacing and body sizes are schematic.`}
            className="bg-canvas border-line mx-auto block w-full max-w-2xl rounded-xl border"
          >
            {SOLAR_PLANETS.map((planet) => (
              <circle
                key={planet.id}
                r={planet.radius}
                fill="none"
                className="stroke-fg/15"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path
              d={alignmentSector(arc)}
              className="fill-accent/15 stroke-accent"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
            <circle r="20" className="fill-highlight" />
            <text
              y="6"
              textAnchor="middle"
              className="fill-canvas font-semibold"
              fontSize="17"
            >
              Sun
            </text>
            {positions.map((p) => (
              <g
                key={p.id}
                transform={`translate(${p.x} ${-p.y})`}
                opacity={selected.includes(p.id) ? 1 : 0.4}
              >
                <title>{p.name}</title>
                {p.id === "saturn" && (
                  <ellipse
                    rx="22"
                    ry="7"
                    fill="none"
                    stroke={p.color}
                    strokeWidth="2"
                    transform="rotate(-25)"
                  />
                )}
                <Marker planet={p} />
              </g>
            ))}
          </svg>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  if (!playing && day >= DAYS) setDay(0);
                  setAnnouncement("");
                  setPlaying(!playing);
                }}
              >
                {playing ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => {
                  setPlaying(false);
                  setDay(0);
                  selectPlanets(SOLAR_GROUPS[0].planets, new Date(START));
                }}
              >
                Reset
              </button>
            </div>
            <time
              className="text-sm font-medium tabular-nums"
              dateTime={time.toISOString()}
            >
              {instant}
            </time>
          </div>
          <label className="block">
            <span className="sr-only">
              Solar system date, 2026 through 2056
            </span>
            <input
              type="range"
              min="0"
              max={DAYS}
              step="0.1"
              value={day}
              aria-valuetext={instant + ", " + spread + " spread"}
              onChange={(e) => {
                setPlaying(false);
                setAnnouncement("");
                setDay(Number(e.target.value));
              }}
              className="accent-accent block w-full"
            />
            <span className="text-fg-muted flex justify-between text-sm">
              <span>2026</span>
              <span>2056</span>
            </span>
          </label>
        </div>
        <fieldset className="min-w-0">
          <legend className="mb-2 font-medium">Include in the arc</legend>
          <div className="grid grid-cols-2 gap-x-3 md:grid-cols-1">
            {positions.map((p) => {
              const checked = selected.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={cn(
                    "border-line flex cursor-pointer items-center gap-2 border-b py-2 text-sm",
                    !checked && "text-fg-muted",
                  )}
                >
                  <input
                    type="checkbox"
                    className="accent-cta size-4 shrink-0"
                    aria-label={p.name}
                    checked={checked}
                    disabled={checked && selected.length === 1}
                    onChange={() =>
                      selectPlanets(
                        checked
                          ? selected.filter((id) => id !== p.id)
                          : [...selected, p.id],
                        time,
                      )
                    }
                  />
                  <svg
                    viewBox="-16 -16 32 32"
                    aria-hidden="true"
                    className="size-6 shrink-0"
                  >
                    <Marker planet={p} />
                  </svg>
                  <span className="flex grow flex-col md:flex-row md:items-baseline md:justify-between">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-fg-muted tabular-nums">
                      {p.distanceAu.toFixed(2)} AU
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className="text-fg-muted mt-3 text-sm">
            Keep at least one planet selected. Distances from the Sun are in
            astronomical units (AU).
          </p>
        </fieldset>
      </div>
      <p className="text-fg-muted text-sm">
        The view looks down from north of the ecliptic. The blue sector follows
        the selected planets, narrowing to a single ray when you choose one.
        Orbit spacing and body sizes are schematic. Playback advances up to one
        year every ten seconds.
      </p>
    </div>
  );
}
