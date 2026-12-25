/**
 * The address of the Moon orbit page: /sky/moon/orbit/?from=&to=&at=
 *
 * Links are shared, so this format is a contract. The Almanac MCP server in
 * mcp/ builds its links with this module and the page reads them with it.
 * Keep it free of imports, since both a Worker and the browser load it.
 */

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
/** The interval Almanac covers: 1950 through 2100. */
const MIN = Date.UTC(1950, 0, 1);
const MAX = Date.UTC(2101, 0, 1);
const PAGE = "https://openwaters.io/sky/moon/orbit/";

export const MAX_ORBIT_DAYS = 366;

export interface OrbitRange {
  from: Date;
  /** Exclusive. */
  to: Date;
  /** The instant to highlight, inside the range. */
  at?: Date;
}

export type ParsedOrbit =
  { ok: true; range: OrbitRange } | { ok: false; message: string };

/** The shortest form that keeps the instant, to the second. */
function format(time: Date): string {
  const iso = time.toISOString();
  if (time.getTime() % DAY_MS === 0) return iso.slice(0, 10);
  const seconds = iso.slice(17, 19);
  return `${iso.slice(0, 16)}${seconds === "00" ? "" : `:${seconds}`}Z`;
}

export function orbitUrl({ from, to, at }: OrbitRange): string {
  // Written out because URLSearchParams would escape the colons.
  return `${PAGE}?from=${format(from)}&to=${format(to)}${at ? `&at=${format(at)}` : ""}`;
}

function fourWeeksAround(time: number) {
  const day = Math.floor(time / DAY_MS) * DAY_MS;
  return {
    from: new Date(Math.max(MIN, day - 14 * DAY_MS)),
    to: new Date(Math.min(MAX, day + 14 * DAY_MS)),
  };
}

/** Four weeks, about one orbit, with the instant highlighted to the minute. */
export function orbitRangeAround(at: Date): OrbitRange {
  const minute = Math.floor(at.getTime() / MINUTE_MS) * MINUTE_MS;
  return { ...fourWeeksAround(minute), at: new Date(minute) };
}

function parseTime(value: string): number | undefined {
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2})(?::(\d{2}))?Z)?$/.exec(
    value,
  );
  if (!match) return;
  const iso = `${match[1]}T${match[2] ?? "00:00"}:${match[3] ?? "00"}.000Z`;
  const time = Date.parse(iso);
  // Date.parse rolls February 30 into March, so compare it with what was asked.
  if (Number.isNaN(time) || new Date(time).toISOString() !== iso) return;
  return time;
}

const failed = (message: string): ParsedOrbit => ({ ok: false, message });

/** Reads a link. Anything unclear is an error, never a different range. */
export function parseOrbitSearch(search: string, now: Date): ParsedOrbit {
  const params = new URLSearchParams(search);
  const times: { from?: number; to?: number; at?: number } = {};
  for (const name of ["from", "to", "at"] as const) {
    const values = params.getAll(name);
    if (values.length === 0) continue;
    if (values.length > 1)
      return failed(`This link has more than one “${name}”.`);
    const time = parseTime(values[0]!);
    if (time === undefined)
      return failed(
        `This link’s “${name}” isn’t a UTC date or time, such as 2026-12-24 or 2026-12-24T08:32Z.`,
      );
    times[name] = time;
  }

  const { from, to, at } = times;
  if (at !== undefined && (at < MIN || at >= MAX))
    return failed("Almanac covers 1950 through 2100.");
  if (from === undefined && to === undefined) {
    return {
      ok: true,
      range:
        at === undefined
          ? fourWeeksAround(now.getTime())
          : { ...fourWeeksAround(at), at: new Date(at) },
    };
  }
  if (from === undefined || to === undefined)
    return failed("This link needs both “from” and “to”.");
  if (from < MIN || to > MAX)
    return failed("Almanac covers 1950 through 2100.");
  if (from >= to) return failed("This link ends before it starts.");
  if (to - from > MAX_ORBIT_DAYS * DAY_MS)
    return failed("This link covers more than a year.");
  if (at !== undefined && (at < from || at >= to))
    return failed("This link highlights a time outside its range.");
  return {
    ok: true,
    range: {
      from: new Date(from),
      to: new Date(to),
      ...(at === undefined ? {} : { at: new Date(at) }),
    },
  };
}
