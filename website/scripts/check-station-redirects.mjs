// Compares the station redirect map with the station pages the stations/ build publishes.
// Both read @slackwater/database, but from separate pins, so run it after bumping the
// database in either package, or when stations/ changes which stations get a page. Build
// stations/ first (`npm run build` there): it writes the catalogue this reads.
import { readFile } from "node:fs/promises";

import { loadStations } from "@slackwater/database";

import { stationTargets } from "../src/utils/station-redirects.ts";

// STATIONS_JSON points the check at another build of the catalogue.
const file =
  process.env.STATIONS_JSON ??
  new URL("../../stations/public/tides/_app/stations.json", import.meta.url);

let index;
try {
  index = JSON.parse(await readFile(file, "utf8"));
} catch (error) {
  console.error(
    `Cannot read the station catalogue (${error.message}). Run \`npm run build\` in stations/ first.`,
  );
  process.exit(1);
}

// The redirect map holds paths without the language folder; the catalogue has `/en`.
const stationPages = new Set(
  index.stations.map(({ path }) => path.replace(/^\/([^/]+)\/en\//, "/$1/")),
);

const { pages, fallbacks } = stationTargets(await loadStations());
const targeted = new Set(Object.values(pages));
const placePages = new Set(
  [...stationPages].flatMap((path) => {
    const parts = path.split("/").filter(Boolean);
    return Array.from(
      { length: parts.length - 2 },
      (_, i) => `/${parts.slice(0, i + 2).join("/")}/`,
    );
  }),
);
const roots = new Set(["/tides/", "/currents/"]);

const problems = [
  ...Object.entries(pages)
    .filter(([, path]) => !stationPages.has(path))
    .map(([id, path]) => `${id}: ${path} is not a station page`),
  ...Object.entries(fallbacks)
    .filter(([, path]) => !roots.has(path) && !placePages.has(path))
    .map(([id, path]) => `${id}: fallback ${path} is not a place page`),
  ...[...stationPages]
    .filter((path) => !targeted.has(path))
    .map((path) => `${path}: published, but no station id redirects to it`),
];

for (const problem of problems) console.log(problem);
console.log(
  `${Object.keys(pages).length} pages and ${Object.keys(fallbacks).length} fallbacks checked, ${problems.length} problems`,
);
process.exitCode = problems.length ? 1 : 0;
