import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  DEFAULT_SUPPORTED_END,
  DEFAULT_SUPPORTED_START,
  earthApsides,
  globalSolarEclipses,
  lunarEclipses,
  lunarEclipseVisibility,
  moonAltAz,
  moonApsides,
  moonEvents,
  moonIllumination,
  moonPosition,
  searchMoonPhases,
  seasons,
  solarEclipses,
  sunAltAz,
  sunEvents,
  sunIsUp,
  sunPosition,
  type Observer,
} from "@openwaters/almanac";
import { z } from "zod";
import { phaseName } from "../../website/src/components/sky/moonPath.ts";
import {
  MAX_ORBIT_DAYS,
  orbitRangeAround,
  orbitUrl,
} from "../../website/src/components/sky/orbitUrl.ts";
import { compareDistance, DISTANCE_KINDS } from "./compare.ts";
import {
  DAY_MS,
  instant,
  ToolError,
  toInstant,
  toMinute,
  toRange,
} from "./time.ts";

export interface SkyOptions {
  now?: () => Date;
}

/** The astronomical unit in kilometers, IAU 2012 Resolution B2. */
const AU_KM = 149_597_870.7;

const latitude = z
  .number()
  .min(-90)
  .max(90)
  .describe("Degrees, north positive");
const longitude = z
  .number()
  .min(-180)
  .max(180)
  .describe("Degrees, east positive");
const optionalPlace = {
  latitude_deg: latitude.optional(),
  longitude_deg: longitude.optional(),
};
const range = {
  start: instant,
  end: instant.describe("End of the range, exclusive; same formats as start"),
};

const fixed = (value: number, digits: number) => Number(value.toFixed(digits));
const orbitAt = (time: Date) => orbitUrl(orbitRangeAround(time));

function observer(args: {
  latitude_deg?: number;
  longitude_deg?: number;
}): Observer | undefined {
  const { latitude_deg, longitude_deg } = args;
  if (latitude_deg === undefined && longitude_deg === undefined) return;
  if (longitude_deg === undefined)
    throw new ToolError("Add longitude_deg to go with latitude_deg.");
  if (latitude_deg === undefined)
    throw new ToolError("Add latitude_deg to go with longitude_deg.");
  return { latitudeDeg: latitude_deg, longitudeDeg: longitude_deg };
}

/** Altitude and azimuth, or nothing when no place was given. */
function direction(
  altAz: typeof sunAltAz,
  time: Date,
  place: Observer | undefined,
) {
  if (!place) return {};
  const { altDeg, azDeg } = altAz(time, place);
  return { altitude_deg: fixed(altDeg, 2), azimuth_deg: fixed(azDeg, 2) };
}

const PHASE_KINDS = {
  new: "new_moon",
  firstQuarter: "first_quarter",
  full: "full_moon",
  lastQuarter: "last_quarter",
} as const;
const SEASON_KINDS = {
  marchEquinox: "march_equinox",
  juneSolstice: "june_solstice",
  septemberEquinox: "september_equinox",
  decemberSolstice: "december_solstice",
} as const;
const SUN_KINDS = {
  rise: "rise",
  set: "set",
  civilDawn: "civil_dawn",
  civilDusk: "civil_dusk",
  nauticalDawn: "nautical_dawn",
  nauticalDusk: "nautical_dusk",
  astroDawn: "astronomical_dawn",
  astroDusk: "astronomical_dusk",
} as const;

/**
 * Whether the Moon is up at the start of a range it neither rises nor sets in.
 * The last crossing settles it, by the same horizon the events use. An altitude
 * would not: the Moon counts as risen while its center is still just below.
 */
function moonIsUp(time: Date, place: Observer): boolean {
  const from = Math.max(DEFAULT_SUPPORTED_START, time.getTime() - 30 * DAY_MS);
  const last = moonEvents(new Date(from), time, place).at(-1);
  if (last) return last.kind === "rise";
  const to = Math.min(DEFAULT_SUPPORTED_END, time.getTime() + 60 * DAY_MS);
  const next = moonEvents(time, new Date(to), place)[0];
  return next ? next.kind === "set" : moonAltAz(time, place).altDeg > 0;
}

const contact = (time: Date | null | undefined) =>
  time ? toMinute(time) : null;

const LUNAR_CONTACTS = {
  p1: "penumbral_begins",
  u1: "partial_begins",
  u2: "total_begins",
  u3: "total_ends",
  u4: "partial_ends",
  p4: "penumbral_ends",
} as const;
type LunarContact = keyof typeof LUNAR_CONTACTS;

function lunarResults(start: Date, end: Date, place: Observer | undefined) {
  return lunarEclipses(start, end).map((eclipse) => {
    const seen = place && lunarEclipseVisibility(eclipse, place);
    return {
      kind: eclipse.kind,
      peak: toMinute(eclipse.peak),
      umbral_magnitude: fixed(eclipse.magUmbral, 3),
      contacts: Object.fromEntries(
        Object.entries(LUNAR_CONTACTS).map(([key, name]) => [
          name,
          contact(eclipse[key as LunarContact]),
        ]),
      ),
      ...(seen && {
        visible_at_peak: seen.visibleAtPeak,
        moon_up_at: Object.entries(LUNAR_CONTACTS)
          .filter(([key]) => seen.contactsVisible[key as LunarContact])
          .map(([, name]) => name),
        moon_altitude_at_peak_deg: fixed(seen.moonGeometricAltAtPeakDeg, 1),
      }),
      orbit_url: orbitAt(eclipse.peak),
    };
  });
}

function solarResults(start: Date, end: Date, place: Observer | undefined) {
  if (place)
    return solarEclipses(start, end, place).map((eclipse) => ({
      kind: eclipse.kind,
      peak: toMinute(eclipse.peak),
      sun_covered_percent: fixed(eclipse.obscuration * 100, 1),
      sun_up_at_peak: eclipse.sunAltDeg.peak > 0,
      sun_altitude_at_peak_deg: fixed(eclipse.sunAltDeg.peak, 1),
      contacts: {
        partial_begins: contact(eclipse.c1),
        [`${eclipse.kind === "annular" ? "annular" : "total"}_begins`]: contact(
          eclipse.c2,
        ),
        [`${eclipse.kind === "annular" ? "annular" : "total"}_ends`]: contact(
          eclipse.c3,
        ),
        partial_ends: contact(eclipse.c4),
      },
      orbit_url: orbitAt(eclipse.peak),
    }));
  return globalSolarEclipses(start, end).map((eclipse) => ({
    kind: eclipse.kind,
    peak: toMinute(eclipse.peak),
    greatest_eclipse: {
      latitude_deg: fixed(eclipse.greatestLatitudeDeg, 1),
      longitude_deg: fixed(eclipse.greatestLongitudeDeg, 1),
      sun_covered_percent: fixed(eclipse.greatestObscuration * 100, 1),
    },
    orbit_url: orbitAt(eclipse.peak),
  }));
}

/**
 * Adds the Almanac tools to a server. Another Open Waters server can register
 * the same tools beside its own.
 */
export function registerSkyTools(
  server: McpServer,
  { now = () => new Date() }: SkyOptions = {},
): void {
  function tool<T extends z.ZodObject>(
    name: string,
    title: string,
    description: string,
    inputSchema: T,
    run: (args: z.infer<T>) => Record<string, unknown>,
  ) {
    const handle = (args: unknown): CallToolResult => {
      try {
        // Through JSON once, so both forms of the result are identical.
        const text = JSON.stringify(run(args as z.infer<T>));
        return {
          content: [{ type: "text", text }],
          structuredContent: JSON.parse(text),
        };
      } catch (error) {
        if (!(error instanceof ToolError)) throw error;
        return {
          isError: true,
          content: [{ type: "text", text: error.message }],
        };
      }
    };
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: inputSchema as z.ZodObject,
        annotations: {
          title,
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      handle,
    );
  }

  const time = instant
    .optional()
    .describe(`${instant.description}. Defaults to now`);
  const at = (value: string | undefined) =>
    value === undefined ? now() : toInstant(value);

  tool(
    "get_moon",
    "Moon at a time",
    "The Moon's distance, phase and position at one time. Add a latitude and longitude for its altitude and azimuth there. The orbit_url opens a drawing of the orbit at that time.",
    z.strictObject({ time, ...optionalPlace }),
    (args) => {
      const place = observer(args);
      const when = at(args.time);
      const { raDeg, decDeg, distanceKm } = moonPosition(when);
      const { fraction, phase, waxing } = moonIllumination(when);
      return {
        time: toMinute(when),
        distance_km: Math.round(distanceKm),
        phase: phaseName(phase),
        illuminated_percent: fixed(fraction * 100, 1),
        waxing,
        right_ascension_deg: fixed(raDeg, 3),
        declination_deg: fixed(decDeg, 3),
        ...direction(moonAltAz, when, place),
        accuracy: "Distance within 70 km, direction within 1 arcminute.",
        orbit_url: orbitAt(when),
      };
    },
  );

  tool(
    "get_sun",
    "Sun at a time",
    "The Sun's distance and position at one time. Add a latitude and longitude for its altitude and azimuth there.",
    z.strictObject({ time, ...optionalPlace }),
    (args) => {
      const place = observer(args);
      const when = at(args.time);
      const { raDeg, decDeg, distanceAu } = sunPosition(when);
      return {
        time: toMinute(when),
        distance_km: Math.round(distanceAu * AU_KM),
        distance_au: fixed(distanceAu, 5),
        right_ascension_deg: fixed(raDeg, 3),
        declination_deg: fixed(decDeg, 3),
        ...direction(sunAltAz, when, place),
        accuracy: "Distance within 0.0001 AU, direction within 1 arcminute.",
      };
    },
  );

  const moonKinds = z.enum([
    "new_moon",
    "first_quarter",
    "full_moon",
    "last_quarter",
    "perigee",
    "apogee",
  ]);
  tool(
    "find_moon_events",
    "Moon phases, perigees and apogees",
    "Every new, quarter and full moon, perigee (closest point) and apogee (farthest point) in a range of at most 366 days, with the Moon's distance at each. To say how unusual a distance is, use compare_moon_distance.",
    z.strictObject({
      ...range,
      kinds: z
        .array(moonKinds)
        .min(1)
        .optional()
        .describe("Only these kinds; defaults to all"),
    }),
    (args) => {
      const { start, end } = toRange(args.start, args.end, MAX_ORBIT_DAYS);
      const events = [
        ...searchMoonPhases(start, end).map((event) => ({
          kind: PHASE_KINDS[event.phase] as z.infer<typeof moonKinds>,
          time: event.time,
          distanceKm: moonPosition(event.time).distanceKm,
        })),
        ...moonApsides(start, end),
      ]
        .filter(({ kind }) => !args.kinds || args.kinds.includes(kind))
        .sort((a, b) => a.time.getTime() - b.time.getTime());
      return {
        events: events.map((event) => ({
          kind: event.kind,
          time: toMinute(event.time),
          distance_km: Math.round(event.distanceKm),
        })),
        accuracy:
          "Phases within 1 minute before rounding down to the minute, perigees and apogees within 20 minutes, distances within 70 km.",
        orbit_url: orbitUrl({ from: start, to: end }),
      };
    },
  );

  tool(
    "find_rise_set",
    "Sun or Moon rise and set",
    "When the Sun or Moon rises and sets at a place, in a range of at most 31 days, for a sea-level horizon. Can include civil, nautical and astronomical twilight for the Sun. Start and end at the place's local midnight, given with its UTC offset, to get one local day.",
    z.strictObject({
      body: z.enum(["sun", "moon"]),
      ...range,
      latitude_deg: latitude,
      longitude_deg: longitude,
      twilight: z
        .boolean()
        .default(false)
        .describe("Include dawn and dusk; Sun only"),
    }),
    (args) => {
      const { start, end } = toRange(args.start, args.end, 31);
      const place = observer(args)!;
      const sun = args.body === "sun";
      const events = sun
        ? sunEvents(start, end, place).flatMap(({ kind, time }) =>
            kind !== "transit" &&
            (args.twilight || kind === "rise" || kind === "set")
              ? [{ kind: SUN_KINDS[kind] as string, time: toMinute(time) }]
              : [],
          )
        : moonEvents(start, end, place).map(({ kind, time }) => ({
            kind: kind as string,
            time: toMinute(time),
          }));
      const crosses = events.some(
        ({ kind }) => kind === "rise" || kind === "set",
      );
      const up = !crosses && (sun ? sunIsUp : moonIsUp)(start, place);
      return {
        body: args.body,
        events,
        ...(!crosses && {
          note: `The ${sun ? "Sun" : "Moon"} does not rise or set here in this range. It stays ${up ? "above" : "below"} the horizon.`,
        }),
        accuracy:
          "Within 1 minute, before rounding down to the minute, for a clear sea-level horizon. Hills and weather change what is seen.",
      };
    },
  );

  tool(
    "find_seasons",
    "Equinoxes, solstices, perihelion and aphelion",
    "Equinoxes and solstices, and when the Earth is closest to the Sun (perihelion) and farthest (aphelion), in a range of at most ten years.",
    z.strictObject(range),
    (args) => {
      const { start, end } = toRange(args.start, args.end, 3660);
      const events = [
        ...seasons(start, end).map(({ kind, time }) => ({
          kind: SEASON_KINDS[kind] as string,
          time: toMinute(time),
        })),
        ...earthApsides(start, end).map(({ kind, time, distanceKm }) => ({
          kind: kind as string,
          time: toMinute(time),
          distance_km: Math.round(distanceKm),
        })),
      ].sort((a, b) => a.time.localeCompare(b.time));
      return {
        events,
        // Measured against every US Naval Observatory time from 1950 through
        // 2100: 302 events, median 21 minutes apart and at most 121.
        accuracy:
          "Equinoxes and solstices within 90 seconds. Perihelion and aphelion times can be about two hours from published ones. Distances within 15,000 km.",
      };
    },
  );

  tool(
    "find_eclipses",
    "Lunar and solar eclipses",
    "Lunar and solar eclipses in a range of at most ten years. Without a place, lists every eclipse on Earth. With a latitude and longitude, says which stages of each lunar eclipse the Moon is up for, and lists only the solar eclipses whose start, peak or end can be seen there. When sun_up_at_peak is false, sun_covered_percent is never seen there. Times are UTC.",
    z.strictObject({
      ...range,
      body: z.enum(["lunar", "solar", "both"]).default("both"),
      ...optionalPlace,
    }),
    (args) => {
      const { start, end } = toRange(args.start, args.end, 3660);
      const place = observer(args);
      return {
        ...(args.body !== "solar" && {
          lunar: lunarResults(start, end, place),
        }),
        ...(args.body !== "lunar" && {
          solar: solarResults(start, end, place),
          safety:
            "Looking at the Sun needs certified eclipse glasses, except during totality itself.",
        }),
        accuracy:
          "Times within 1 minute before rounding down to the minute, except the local peak of a solar eclipse, within 5 minutes. A contact is null when that stage does not happen.",
      };
    },
  );

  tool(
    "compare_moon_distance",
    "How unusual a Moon distance is",
    "Ranks one perigee, apogee, full moon or new moon by distance against every other of its kind from 1950 through 2100, or a shorter span. Gives the last and next one closer (farther for an apogee), and flags differences too small to be sure of. Use it for questions such as whether the Moon is unusually close, or which full moon is the closest since a date.",
    z.strictObject({
      kind: z.enum(DISTANCE_KINDS),
      near: instant.describe(
        "The event nearest this time is the one compared; same formats as other times",
      ),
      from: instant.optional().describe("Compare from here; defaults to 1950"),
      to: instant
        .optional()
        .describe("Compare up to here, exclusive; defaults to the end of 2100"),
    }),
    (args) =>
      compareDistance(
        args.kind,
        toInstant(args.near),
        toRange(
          args.from ?? new Date(DEFAULT_SUPPORTED_START).toISOString(),
          args.to ?? new Date(DEFAULT_SUPPORTED_END).toISOString(),
          Infinity,
        ),
      ),
  );
}
