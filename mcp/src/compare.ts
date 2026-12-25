import {
  orbitRangeAround,
  orbitUrl,
} from "../../website/src/components/sky/orbitUrl.ts";
import distances from "./distances.json" with { type: "json" };
import { ToolError, toMinute } from "./time.ts";

export const DISTANCE_KINDS = [
  "perigee",
  "apogee",
  "full_moon",
  "new_moon",
] as const;
export type DistanceKind = (typeof DISTANCE_KINDS)[number];

/**
 * Almanac's Moon distances are within 70 km of JPL's (docs/CONTRACT.md in
 * almanac), so the order of two is only sure when they differ by twice that.
 */
export const SURE_KM = 140;

interface Entry {
  time: number;
  km: number;
}

const tables = Object.fromEntries(
  DISTANCE_KINDS.map((kind) => [
    kind,
    distances[kind].map(([time, km]) => ({ time: time!, km: km! })),
  ]),
) as Record<DistanceKind, Entry[]>;

const show = ({ time, km }: Entry) => ({
  time: toMinute(time),
  distance_km: Math.round(km),
});

/** Ranks the event nearest a time among the others of its kind. */
export function compareDistance(
  kind: DistanceKind,
  near: Date,
  range: { start: Date; end: Date },
) {
  const event = tables[kind].reduce((a, b) =>
    Math.abs(b.time - near.getTime()) < Math.abs(a.time - near.getTime())
      ? b
      : a,
  );
  const entries = tables[kind].filter(
    ({ time }) => time >= range.start.getTime() && time < range.end.getTime(),
  );
  if (!entries.includes(event))
    throw new ToolError(
      `The ${kind.replace("_", " ")} nearest that time, ${toMinute(event.time)}, is outside the years being compared.`,
    );

  // How much more extreme another event is: closer, or for an apogee farther.
  const direction = kind === "apogee" ? 1 : -1;
  const beyond = (other: Entry) => (other.km - event.km) * direction;
  const describe = (other: Entry | undefined) =>
    other
      ? {
          ...show(other),
          difference_km: Math.round(beyond(other)),
          too_close_to_call: beyond(other) <= SURE_KM,
        }
      : null;

  const more = entries.filter((other) => beyond(other) > 0);
  const before = more.filter(({ time }) => time < event.time);
  const after = more.filter(({ time }) => time > event.time);
  const clearly = (other: Entry) => beyond(other) > SURE_KM;
  const word = kind === "apogee" ? "farther" : "closer";

  return {
    kind,
    event: show(event),
    compared_from: toMinute(range.start),
    compared_to: toMinute(range.end),
    out_of: entries.length,
    rank: more.length + 1,
    rank_range: [
      entries.filter(clearly).length + 1,
      entries.filter((other) => beyond(other) >= -SURE_KM).length,
    ],
    [`previous_${word}`]: describe(before.at(-1)),
    [`previous_clearly_${word}`]: describe(before.findLast(clearly)),
    [`next_${word}`]: describe(after[0]),
    [`next_clearly_${word}`]: describe(after.find(clearly)),
    top: entries
      .toSorted((a, b) => (b.km - a.km) * direction)
      .slice(0, 5)
      .map(show),
    note: `Rank 1 is the ${kind === "apogee" ? "farthest" : "closest"}. Each distance can be off by up to 70 km, so events within ${SURE_KM} km of each other may really be in the other order; rank_range allows for that. Almanac works out distances from the known pattern of the Moon's motion. Appearing here means an approach was predictable from that pattern. The model assumes a regular orbit, so it cannot show whether the real orbit is stable.`,
    orbit_url: orbitUrl(orbitRangeAround(new Date(event.time))),
  };
}
