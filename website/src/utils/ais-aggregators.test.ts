import assert from "node:assert/strict";
import { test } from "node:test";
import * as directory from "./ais-aggregators.ts";

const entry = {
  id: "example",
  name: "Example AIS",
  protocols: "UDP",
  signup: "Request a port.",
  benefit: "Station statistics.",
  setupUrl: "https://example.org/ais",
  checkedOn: "2026-12-07",
  access: {
    free: {
      status: "yes",
      detail: "Public map.",
      sourceUrl: "https://example.org/map",
    },
    research: { status: "unconfirmed" },
    contributors: { status: "unconfirmed" },
    commercial: { status: "unconfirmed" },
    shareElsewhere: { status: "unconfirmed" },
    redistribute: { status: "unconfirmed" },
  },
  receptionLicense: null,
};

test("loads directory entries from a versioned GitHub release", async (t) => {
  let requested = "";
  t.mock.method(globalThis, "fetch", async (url: string) => {
    requested = url;
    return Response.json([entry]);
  });

  assert.deepEqual(await directory.loadAisAggregators(), [entry]);
  assert.match(
    requested,
    /^https:\/\/github\.com\/openwatersio\/awesome-ais-aggregators\/releases\/download\/v\d+\.\d+\.\d+\/aggregators\.json$/,
  );
});

test("rejects a missing release or invalid directory entries", async (t) => {
  const responses = [
    new Response(null, { status: 404 }),
    Response.json([]),
    Response.json([{ ...entry, setupUrl: "javascript:alert(1)" }]),
    Response.json([{ ...entry, checkedOn: "2026-02-30" }]),
    Response.json([entry, { ...entry, name: "Another network" }]),
    Response.json([{ ...entry, access: undefined }]),
    Response.json([
      {
        ...entry,
        access: {
          ...entry.access,
          free: { status: "yes", detail: "Public map." },
        },
      },
    ]),
  ];
  t.mock.method(globalThis, "fetch", async () => responses.shift());

  for (const message of [
    /HTTP 404/,
    /AIS aggregator directory/,
    /setupUrl/,
    /checkedOn/,
    /unique/,
    /access/,
    /sourceUrl/,
  ]) {
    await assert.rejects(directory.loadAisAggregators(), message);
  }
});
