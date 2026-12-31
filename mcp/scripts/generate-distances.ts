// Writes src/distances.json: every perigee, apogee, full moon and new moon
// Almanac covers, as [epoch ms, km]. Finding them takes hundreds of
// milliseconds, which is too much for each request.
import { writeFileSync } from "node:fs";
import {
  DEFAULT_SUPPORTED_END,
  DEFAULT_SUPPORTED_START,
  moonApsides,
  moonPosition,
  searchMoonPhases,
} from "@openwaters/almanac";

const start = new Date(DEFAULT_SUPPORTED_START);
const end = new Date(DEFAULT_SUPPORTED_END);
const apsides = moonApsides(start, end);
const phases = searchMoonPhases(start, end);
const round = (km: number) => Math.round(km * 10) / 10;

const apsis = (wanted: "perigee" | "apogee") =>
  apsides
    .filter(({ kind }) => kind === wanted)
    .map(({ time, distanceKm }) => [time.getTime(), round(distanceKm)]);
const phase = (wanted: "full" | "new") =>
  phases
    .filter(({ phase }) => phase === wanted)
    .map(({ time }) => [time.getTime(), round(moonPosition(time).distanceKm)]);

writeFileSync(
  new URL("../src/distances.json", import.meta.url),
  JSON.stringify({
    perigee: apsis("perigee"),
    apogee: apsis("apogee"),
    full_moon: phase("full"),
    new_moon: phase("new"),
  }),
);
