import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import {
  isStationPath,
  routeToStations,
  WEBSITE_TIDE_PAGES,
} from "./station-paths.ts";

test("claims tide and current paths that are not this site's pages", () => {
  for (const p of [
    "/tides/ca/bc/victoria/",
    "/tides/ca",
    "/tides/victoria/",
    "/currents",
    "/currents/",
    "/currents/us/wa/",
    "/tides/en",
    "/tides/en/",
    "/tides",
    "/tides/",
  ])
    assert.equal(isStationPath(p), true, p);
});

test("keeps this site's own pages", () => {
  for (const p of [
    "/tides/harmonics",
    "/tides/harmonics/",
    "/tides/database/",
    "/tides/slackwater/",
    "/tides/neaps",
    "/tides/stations/",
    "/tides/stations/noaa/9447130",
    "/tidesx/ca/",
    "/ais/vessels/",
  ])
    assert.equal(isStationPath(p), false, p);
});

test("lists every page this site has under /tides/", () => {
  const dir = new URL("../pages/tides/", import.meta.url);
  const names = readdirSync(dir).map((name) => name.replace(/\.[^.]+$/, ""));
  const known: readonly string[] = WEBSITE_TIDE_PAGES;
  for (const name of names)
    if (name !== "index") assert.ok(known.includes(name), name);
});

test("hands station paths to the STATIONS binding and nothing else", async () => {
  const seen: string[] = [];
  const stations = {
    fetch: async (request: Request) => {
      seen.push(new URL(request.url).pathname);
      return new Response("stations");
    },
  };
  for (const p of [
    "/tides/ca/bc/victoria/",
    "/currents/",
    "/tides/en/",
    "/tides/",
  ]) {
    const response = routeToStations(
      new Request(`https://openwaters.io${p}`),
      stations,
    );
    assert.equal(await (await response)?.text(), "stations", p);
  }
  for (const p of [
    "/tides/harmonics/",
    "/tides/stations/noaa/9447130",
    "/ais/",
  ])
    assert.equal(
      routeToStations(new Request(`https://openwaters.io${p}`), stations),
      undefined,
      p,
    );
  assert.deepEqual(seen, [
    "/tides/ca/bc/victoria/",
    "/currents/",
    "/tides/en/",
    "/tides/",
  ]);
});
