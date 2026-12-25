import { moonPosition } from "@openwaters/almanac";
import type { OrbitRange } from "./orbitUrl.ts";

const DEG = Math.PI / 180;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const J2000 = Date.UTC(2000, 0, 1, 12);

/**
 * A point on the orbit, seen from north of the ecliptic with the Earth at the
 * origin. x and y are thousands of kilometers, with y down as SVG draws it.
 *
 * The angle is ecliptic longitude and the radius is the full distance. A flat
 * projection would shorten the distance by up to 0.4% where the orbit tilts
 * away from the ecliptic, enough to blur how close a perigee is.
 */
export interface OrbitPoint {
  time: number;
  distanceKm: number;
  longitudeDeg: number;
  x: number;
  y: number;
}

/**
 * Ecliptic longitude from right ascension and declination of date.
 * Mean obliquity: Meeus, Astronomical Algorithms, 22.2, to its linear term.
 */
export function eclipticLongitudeDeg(
  raDeg: number,
  decDeg: number,
  time: Date,
): number {
  const centuries = (time.getTime() - J2000) / (36525 * DAY_MS);
  const obliquity = (23.4392911 - 0.0130042 * centuries) * DEG;
  const longitude =
    Math.atan2(
      Math.sin(raDeg * DEG) * Math.cos(obliquity) +
        Math.tan(decDeg * DEG) * Math.sin(obliquity),
      Math.cos(raDeg * DEG),
    ) / DEG;
  return (longitude + 360) % 360;
}

export function orbitPoint(time: number): OrbitPoint {
  const at = new Date(time);
  const { raDeg, decDeg, distanceKm } = moonPosition(at);
  const longitudeDeg = eclipticLongitudeDeg(raDeg, decDeg, at);
  const radius = distanceKm / 1000;
  return {
    time,
    distanceKm,
    longitudeDeg,
    x: radius * Math.cos(longitudeDeg * DEG),
    y: -radius * Math.sin(longitudeDeg * DEG),
  };
}

/**
 * Where to write the name of each perigee and apogee. A 28-day range can hold
 * two of a kind at nearly the same place, so any within `reach` of each other,
 * in thousands of kilometers, share one label on the orbit between them.
 */
export function apsisLabels<T extends { time: number; apsis?: string }>(
  events: T[],
  reach: number,
): { events: T[]; x: number; y: number }[] {
  const groups: { events: T[]; points: OrbitPoint[] }[] = [];
  for (const event of events) {
    const point = orbitPoint(event.time);
    const group = groups.find(
      ({ events, points }) =>
        events[0]!.apsis === event.apsis &&
        points.every((p) => Math.hypot(p.x - point.x, p.y - point.y) < reach),
    );
    if (group) {
      group.events.push(event);
      group.points.push(point);
    } else groups.push({ events: [event], points: [point] });
  }
  return groups.map(({ events, points }) => {
    const x = points.reduce((sum, p) => sum + p.x, 0);
    const y = points.reduce((sum, p) => sum + p.y, 0);
    const radius =
      points.reduce((sum, p) => sum + p.distanceKm, 0) / points.length / 1000;
    const scale = radius / Math.hypot(x, y);
    return { events, x: x * scale, y: y * scale };
  });
}

/** The last whole second of a range, since `to` is exclusive. */
export function lastInstant({ from, to }: OrbitRange): number {
  return Math.max(from.getTime(), to.getTime() - 1000);
}

/** Hourly for a month, and every four hours for a year. */
export function orbitSamples(range: OrbitRange): OrbitPoint[] {
  const start = range.from.getTime();
  const end = lastInstant(range);
  const hours = (end - start) / HOUR_MS;
  const count = Math.max(
    96,
    Math.ceil(hours / Math.max(1, Math.ceil(hours / 2200))),
  );
  return Array.from({ length: count + 1 }, (_, i) =>
    orbitPoint(Math.round(start + ((end - start) * i) / count)),
  );
}

/**
 * The time the Moon is in a direction. A long range passes it once a month, so
 * a small cost per day picks the pass closest to `near`. Dragging also limits
 * how far one move can reach, so the Moon can't jump to another orbit.
 */
export function timeAtAngle(
  samples: OrbitPoint[],
  angleDeg: number,
  near: number,
  maxDays = Infinity,
): number {
  let best = near;
  let lowest = Infinity;
  for (const { time, longitudeDeg } of samples) {
    const days = Math.abs(time - near) / DAY_MS;
    if (days > maxDays) continue;
    const turn = (((longitudeDeg - angleDeg + 180) % 360) + 360) % 360;
    const cost = Math.abs(turn - 180) + days * 0.1;
    if (cost < lowest) {
      lowest = cost;
      best = time;
    }
  }
  return best;
}
