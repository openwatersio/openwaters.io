import { DEFAULT_SUPPORTED_END, moonPosition } from "@openwaters/almanac";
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

/** The last instant of a range the engine can compute; `to` is exclusive. */
export function lastInstant({ to }: OrbitRange): number {
  return Math.min(to.getTime(), DEFAULT_SUPPORTED_END - 1);
}

/** Hourly for a month, and every four hours for a year. */
export function orbitSamples(range: OrbitRange): OrbitPoint[] {
  const start = range.from.getTime();
  const end = lastInstant(range);
  const hours = (end - start) / HOUR_MS;
  const count = Math.max(96, Math.ceil(hours / Math.ceil(hours / 2200)));
  return Array.from({ length: count + 1 }, (_, i) =>
    orbitPoint(Math.round(start + ((end - start) * i) / count)),
  );
}

/**
 * The time the Moon is in a direction. A long range passes it once a month, so
 * this looks within half an orbit of `near`.
 */
export function timeAtAngle(
  samples: OrbitPoint[],
  angleDeg: number,
  near: number,
): number {
  let best = near;
  let smallest = Infinity;
  for (const { time, longitudeDeg } of samples) {
    if (Math.abs(time - near) > 14 * DAY_MS) continue;
    const turn = (((longitudeDeg - angleDeg + 180) % 360) + 360) % 360;
    const off = Math.abs(turn - 180);
    if (off < smallest) {
      smallest = off;
      best = time;
    }
  }
  return best;
}
