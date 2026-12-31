import {
  planetAltAz,
  planetEvents,
  planetHeliocentricPosition,
  planetParades,
  planetPosition,
  sunAltAz,
  sunEvents,
  type Planet,
  type PlanetParade,
} from "@openwaters/almanac";
import type { Place } from "./LocationPicker.tsx";
import { twilightBands } from "./demoData.ts";
import { DAY_MS, MINUTE_MS, startOfCivilDate, zonedDayKey } from "./time.ts";

export const PLANETS = [
  { id: "mercury", name: "Mercury", color: "#c4c8d0" },
  { id: "venus", name: "Venus", color: "#f3d68a" },
  { id: "mars", name: "Mars", color: "#ff947d" },
  { id: "jupiter", name: "Jupiter", color: "#e5b88e" },
  { id: "saturn", name: "Saturn", color: "#b8a7ef" },
  { id: "uranus", name: "Uranus", color: "#8fd9d2" },
  { id: "neptune", name: "Neptune", color: "#7f9cf5" },
] as const;

export function paradeTimes(
  { startUtc, endUtc }: Pick<PlanetParade, "startUtc" | "endUtc">,
  timeZone: string,
  locale?: string,
) {
  const duration = endUtc.getTime() - startUtc.getTime();
  const clock: Intl.DateTimeFormatOptions = {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    second: duration < MINUTE_MS ? "2-digit" : undefined,
    fractionalSecondDigits: duration < 1000 ? 3 : undefined,
    timeZoneName: "short",
  };
  const dated = { ...clock, month: "short", day: "numeric" } as const;
  const sameDay =
    zonedDayKey(timeZone, startUtc) === zonedDayKey(timeZone, endUtc);
  // formatRange can label both ends with the same zone across a clock change.
  return `${startUtc.toLocaleString(locale, dated)} – ${endUtc.toLocaleString(locale, sameDay ? clock : dated)}`;
}

export const FIRST_EVENING = "1951-01-01";
export const LAST_EVENING = "2099-12-30";

export function planetNight(date: string, place: Place) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < FIRST_EVENING ||
    date > LAST_EVENING ||
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date
  )
    throw new RangeError(
      `Choose an evening from ${FIRST_EVENING} through ${LAST_EVENING}.`,
    );
  const observer = { latitudeDeg: place.lat, longitudeDeg: place.lon };
  const day = Date.parse(date);
  const midnight = startOfCivilDate(place.tz, day);
  const next = startOfCivilDate(place.tz, day + DAY_MS);
  if (+midnight === +next)
    throw new RangeError("That date does not exist here.");
  // In high latitudes the evening's sunset can fall before 12:00 or after
  // midnight. Use the solar day between consecutive upper transits.
  const events = sunEvents(
    midnight,
    new Date(next.getTime() + 2 * DAY_MS),
    observer,
  );
  const [noon, nextNoon] = events.filter((e) => e.kind === "transit");
  if (!noon || noon.time >= next || !nextNoon)
    throw new RangeError(
      `No solar noon falls on this date in ${place.tz} at this location. Check your device time zone or choose a nearby date.`,
    );
  const sunset = events.find(
    (e) => e.kind === "set" && e.time >= noon.time && e.time < nextNoon.time,
  )?.time;
  const start = sunset ?? noon.time;
  const limit = new Date(start.getTime() + DAY_MS);
  const sunrise =
    sunset &&
    events.find((e) => e.kind === "rise" && e.time > sunset && e.time <= limit)
      ?.time;
  const end = sunrise ?? limit;
  const samples = Array.from({ length: 145 }, (_, i) => {
    const time = new Date(
      start.getTime() + ((end.getTime() - start.getTime()) * i) / 144,
    );
    return {
      time,
      sun: sunAltAz(time, observer).altDeg,
      altitudes: PLANETS.map((p) => planetAltAz(p.id, time, observer).altDeg),
    };
  });
  return {
    start,
    end,
    samples,
    bands: twilightBands(start, end, observer, events),
    parades: (minimumPlanets: number, sunAltitudeDeg = -6) =>
      planetParades(start, end, observer, minimumPlanets, sunAltitudeDeg),
    polar: !sunset
      ? samples.every((s) => s.sun > 0)
        ? "The Sun stays above the horizon."
        : "There is no sunset this evening. The chart shows 24 hours."
      : !sunrise
        ? "There is no following sunrise in this window. A full 24 hours is shown."
        : "",
    events: PLANETS.map((p) => planetEvents(p.id, start, end, observer)),
  };
}

export const WANDER_EXAMPLES = {
  mars: { name: "Mars", start: "2022-09-01", end: "2023-03-01" },
  jupiter: { name: "Jupiter", start: "2024-07-01", end: "2025-04-01" },
  saturn: { name: "Saturn", start: "2024-04-01", end: "2025-01-01" },
} as const;

export function wanderTrack(planet: keyof typeof WANDER_EXAMPLES) {
  const example = WANDER_EXAMPLES[planet];
  const start = Date.parse(`${example.start}T00:00:00Z`);
  const end = Date.parse(`${example.end}T00:00:00Z`);
  let previous = 0;
  return Array.from(
    { length: Math.round((end - start) / DAY_MS) + 1 },
    (_, i) => {
      const time = new Date(start + i * DAY_MS);
      const position = planetPosition(planet, time);
      const ra =
        i === 0
          ? position.raDeg
          : previous +
            (((((position.raDeg - previous) % 360) + 540) % 360) - 180);
      previous = ra;
      return {
        time,
        ra,
        dec: position.decDeg,
        earth: planetHeliocentricPosition("earth", time),
        planet: planetHeliocentricPosition(planet as Planet, time),
      };
    },
  );
}
