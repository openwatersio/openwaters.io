// Requests the API through the routes the gateway forwards. With TEST_API_URL set
// (CI runs the Worker in wrangler dev), it tests the workerd build that production
// loads; without it, the Express app in Node, which reads the database's Node build.
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { createTidesApp } from "../src/app.ts";

let base = process.env.TEST_API_URL ?? "";
let close = () => {};

before(async () => {
  if (base) return;
  // compress:false, as the Worker runs it.
  const server = createTidesApp({ compress: false }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});

after(() => close());

const span = "start=2026-12-15T00:00:00Z&end=2026-12-16T00:00:00Z";
const get = async (path: string) => {
  const response = await fetch(`${base}${path}`);
  return { status: response.status, body: await response.json() };
};

test("predicts a station the station pages link, new in database 1.0.5", async () => {
  // Sisimiut, Greenland: the API answered "Station not found" while its page linked it.
  const { status, body } = await get(
    `/tides/stations/dmi/2991460/extremes?${span}`,
  );
  assert.equal(status, 200);
  assert.equal(body.station.id, "dmi/2991460");
  assert.ok(body.extremes.length > 0);
});

test("finds a renamed CHS station by its former id", async () => {
  const { status, body } = await get("/tides/stations/chs-campbell-river");
  assert.equal(status, 200);
  assert.equal(body.id, "chs/08074");
  assert.equal(body.predictions, false);
});

test("refuses CHS predictions with 451", async () => {
  const tide = await get(`/tides/stations/chs/08074/extremes?${span}`);
  assert.equal(tide.status, 451);
  const current = await get(`/currents/stations/chs/07527/events?${span}`);
  assert.equal(current.status, 451);
});

test("answers a position beside a CHS port only from the same harbor", async () => {
  const halifax = await get(
    `/tides/extremes?latitude=44.65&longitude=-63.57&${span}`,
  );
  assert.equal(halifax.status, 200);
  assert.equal(halifax.body.station.name, "Halifax");
  // Outer Wood Island: the nearest station with predictions is 31 km away.
  const island = await get(
    `/tides/extremes?latitude=44.6068&longitude=-66.8182&${span}`,
  );
  assert.equal(island.status, 451);
});

test("predicts current events at a NOAA station", async () => {
  const { status, body } = await get(
    `/currents/stations/noaa/PUG1515/events?${span}`,
  );
  assert.equal(status, 200);
  assert.equal(body.station.id, "noaa/PUG1515");
  assert.ok(body.events.some((e: { kind: string }) => e.kind === "maxFlood"));
});
