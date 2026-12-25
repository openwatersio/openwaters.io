import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { parseOrbitSearch } from "../../website/src/components/sky/orbitUrl.ts";
import { createServer } from "../src/server.ts";

const NOW = new Date("2026-12-24T18:00:00Z");
const server = createServer({ now: () => NOW });
const client = new Client({ name: "test", version: "1" });
const [near, far] = InMemoryTransport.createLinkedPair();
await Promise.all([server.connect(near), client.connect(far)]);

// Tool results are untyped JSON on the wire, and the tests read them that way.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

async function raw(name: string, args: Record<string, unknown>): Promise<Json> {
  return client.callTool({ name, arguments: args });
}
async function call(name: string, args: Record<string, unknown> = {}) {
  const result = await raw(name, args);
  assert.ok(!result.isError, result.content?.[0]?.text);
  assert.deepEqual(
    JSON.parse(result.content[0].text),
    result.structuredContent,
  );
  return result.structuredContent as Json;
}
async function fails(name: string, args: Record<string, unknown>) {
  const result = await raw(name, args);
  assert.equal(
    result.isError,
    true,
    `${name} should refuse ${JSON.stringify(args)}`,
  );
  return result.content[0].text as string;
}
const minutesApart = (a: string, b: string) =>
  Math.abs(Date.parse(a) - Date.parse(b)) / 60_000;

test("the server lists seven read-only tools", async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), [
    "compare_moon_distance",
    "find_eclipses",
    "find_moon_events",
    "find_rise_set",
    "find_seasons",
    "get_moon",
    "get_sun",
  ]);
  for (const tool of tools) {
    assert.ok(tool.title && tool.description);
    assert.equal(tool.annotations?.readOnlyHint, true);
    assert.equal(tool.annotations?.openWorldHint, false);
  }
});

test("get_moon gives the distance, phase and a link that opens", async () => {
  const moon = await call("get_moon", { time: "2026-12-24T08:32:10Z" });
  assert.equal(moon.distance_km, 356641);
  assert.equal(moon.phase, "Full moon");
  assert.equal(
    moon.orbit_url,
    "https://openwaters.io/sky/moon/orbit/?from=2026-12-10&to=2027-01-07&at=2026-12-24T08:32Z",
  );
  assert.equal(moon.altitude_deg, undefined);
});

test("time defaults to now, and an offset is converted to UTC", async () => {
  assert.equal((await call("get_moon")).time, "2026-12-24T18:00Z");
  assert.equal(
    (await call("get_sun", { time: "2026-06-01T12:00:00-07:00" })).time,
    "2026-06-01T19:00Z",
  );
});

test("a place adds altitude and azimuth", async () => {
  const place = { latitude_deg: 51.4779, longitude_deg: 0 };
  const sun = await call("get_sun", { time: "2026-06-21T12:00:00Z", ...place });
  // Solstice noon at Greenwich: 90 - 51.48 + 23.44.
  assert.ok(Math.abs(sun.altitude_deg - 61.96) < 0.1);
  assert.ok(Math.abs(sun.azimuth_deg - 180) < 2);
  assert.ok(sun.distance_km > 151_900_000 && sun.distance_km < 152_110_000);
  const moon = await call("get_moon", {
    time: "2026-06-21T12:00:00Z",
    ...place,
  });
  assert.equal(typeof moon.altitude_deg, "number");
});

test("half a place is an error, not an answer for the Earth's center", async () => {
  for (const name of ["get_moon", "get_sun"]) {
    assert.match(await fails(name, { latitude_deg: 48 }), /longitude_deg/);
    assert.match(await fails(name, { longitude_deg: 12 }), /latitude_deg/);
  }
});

// US Naval Observatory times, from fixtures/raw/usno in the almanac repository.
test("find_moon_events matches published phases", async () => {
  const { events, orbit_url } = await call("find_moon_events", {
    start: "2026-12-01",
    end: "2027-01-01",
  });
  for (const [kind, time] of [
    ["last_quarter", "2026-12-01T06:08Z"],
    ["new_moon", "2026-12-09T00:52Z"],
    ["first_quarter", "2026-12-17T05:42Z"],
    ["full_moon", "2026-12-24T01:28Z"],
  ]) {
    const event = events.find(
      (e: Json) => e.kind === kind && minutesApart(e.time, time!) < 1440,
    );
    assert.ok(
      event && minutesApart(event.time, time!) <= 1,
      `${kind} ${event?.time}`,
    );
    assert.ok(event.distance_km > 356_000);
  }
  const perigee = events.find(
    (e: Json) => e.kind === "perigee" && e.time > "2026-12-20",
  );
  assert.equal(perigee.time, "2026-12-24T08:32Z");
  assert.ok(
    events.every((e: Json, i: number) => !i || events[i - 1].time <= e.time),
  );
  assert.equal(
    orbit_url,
    "https://openwaters.io/sky/moon/orbit/?from=2026-12-01&to=2027-01-01",
  );
});

test("find_moon_events can return only some kinds", async () => {
  const { events } = await call("find_moon_events", {
    start: "2026-01-01",
    end: "2027-01-01",
    kinds: ["perigee"],
  });
  assert.ok(events.length >= 13);
  assert.ok(events.every((e: Json) => e.kind === "perigee"));
});

// US Naval Observatory times, from grid-48p7621-2026-06-21.json in the same place.
for (const [body, set, rise] of [
  ["sun", "2026-06-21T04:19Z", "2026-06-21T12:09Z"],
  ["moon", "2026-06-21T07:50Z", "2026-06-21T20:17Z"],
] as const) {
  test(`find_rise_set matches published ${body} times`, async () => {
    const { events } = await call("find_rise_set", {
      body,
      start: "2026-06-21",
      end: "2026-06-22",
      latitude_deg: 48.7621,
      longitude_deg: -123.052,
    });
    assert.deepEqual(
      events.map((e: Json) => e.kind),
      ["set", "rise"],
    );
    assert.ok(minutesApart(events[0].time, set) <= 1);
    assert.ok(minutesApart(events[1].time, rise) <= 1);
  });
}

test("find_rise_set explains a day with no rise or set", async () => {
  const span = { latitude_deg: 80, longitude_deg: 15, body: "sun" };
  const summer = await call("find_rise_set", {
    ...span,
    start: "2026-06-21",
    end: "2026-06-22",
  });
  assert.deepEqual(summer.events, []);
  assert.match(summer.note, /above the horizon/);
  const winter = await call("find_rise_set", {
    ...span,
    start: "2026-12-21",
    end: "2026-12-22",
  });
  assert.match(winter.note, /below the horizon/);
});

test("find_rise_set adds twilight only when asked", async () => {
  const args = {
    body: "sun",
    start: "2026-03-20",
    end: "2026-03-21",
    latitude_deg: 40,
    longitude_deg: 0,
  };
  assert.equal((await call("find_rise_set", args)).events.length, 2);
  assert.equal(
    (await call("find_rise_set", { ...args, twilight: true })).events.length,
    8,
  );
});

test("find_seasons matches published 2026 times", async () => {
  const { events } = await call("find_seasons", {
    start: "2026-01-01",
    end: "2027-01-01",
  });
  for (const [kind, time, within] of [
    ["march_equinox", "2026-03-20T14:46Z", 2],
    ["june_solstice", "2026-06-21T08:24Z", 2],
    ["september_equinox", "2026-09-23T00:05Z", 2],
    ["december_solstice", "2026-12-21T20:50Z", 2],
  ] as const) {
    const event = events.find((e: Json) => e.kind === kind);
    assert.ok(
      minutesApart(event.time, time) <= within,
      `${kind} ${event.time}`,
    );
  }
  assert.ok(
    events.some(
      (e: Json) => e.kind === "perihelion" && e.distance_km < 147_110_000,
    ),
  );
  assert.ok(
    events.some(
      (e: Json) => e.kind === "aphelion" && e.distance_km > 152_080_000,
    ),
  );
});

// NASA's Espenak catalogs give Terrestrial Time, 75 seconds ahead of UT in 2026:
// 11:34:52 on March 3 and 17:47:06 on August 12.
test("find_eclipses matches the 2026 catalog", async () => {
  const { lunar, solar } = await call("find_eclipses", {
    start: "2026-01-01",
    end: "2027-01-01",
  });
  assert.deepEqual(
    lunar.map((e: Json) => e.kind),
    ["total", "partial"],
  );
  assert.ok(minutesApart(lunar[0].peak, "2026-03-03T11:33:37Z") <= 1);
  assert.deepEqual(
    solar.map((e: Json) => e.kind),
    ["annular", "total"],
  );
  assert.ok(minutesApart(solar[1].peak, "2026-08-12T17:45:51Z") <= 1);
});

test("find_eclipses for a place says what is visible there", async () => {
  const { lunar, solar } = await call("find_eclipses", {
    start: "2026-01-01",
    end: "2027-01-01",
    latitude_deg: 43.36, // A Coruña, on the August path of totality
    longitude_deg: -8.41,
  });
  assert.equal(lunar[0].visible_at_peak, false);
  assert.equal(solar[0].sun_up_at_peak, true);
  assert.equal(solar.length, 1);
  assert.equal(solar[0].kind, "total");
  assert.equal(solar[0].sun_covered_percent, 100);
  assert.ok(solar[0].contacts.total_begins < solar[0].contacts.total_ends);
});

test("find_eclipses can return one body", async () => {
  const result = await call("find_eclipses", {
    start: "2026-01-01",
    end: "2027-01-01",
    body: "solar",
  });
  assert.equal(result.lunar, undefined);
  assert.equal(result.solar.length, 2);
});

test("compare_moon_distance ranks today's perigee and flags the near tie", async () => {
  const result = await call("compare_moon_distance", {
    kind: "perigee",
    near: "2026-12-24",
  });
  assert.equal(result.event.time, "2026-12-24T08:32Z");
  assert.equal(result.event.distance_km, 356641);
  assert.equal(result.rank, 33);
  assert.equal(result.out_of, 2002);
  assert.ok(result.rank_range[0] < 33 && result.rank_range[1] > 33);
  // 79 km closer, inside the 140 km that two 70 km errors allow.
  assert.equal(result.previous_closer.time.slice(0, 10), "2023-01-21");
  assert.equal(result.previous_closer.too_close_to_call, true);
  assert.equal(result.previous_clearly_closer.too_close_to_call, false);
  assert.ok(result.previous_clearly_closer.difference_km > 140);
  assert.equal(result.next_closer.time.slice(0, 10), "2034-11-25");
  // 29 km farther by the model, so it could really be the closer one.
  assert.equal(result.next_possibly_closer.time.slice(0, 10), "2028-02-10");
  assert.ok(result.next_possibly_closer.difference_km < 0);
  assert.equal(result.next_possibly_closer.too_close_to_call, true);
  assert.ok(
    result.previous_possibly_closer.time >= result.previous_closer.time,
  );
  assert.match(result.note, /cannot show/);
  assert.match(result.orbit_url, /at=2026-12-24T08:32Z$/);
});

test("compare_moon_distance answers 'closest full moon since'", async () => {
  const result = await call("compare_moon_distance", {
    kind: "full_moon",
    near: "2026-12-24",
    from: "2018-02-01",
    to: "2027-01-01",
  });
  assert.equal(result.rank, 1);
  assert.equal(result.top[0].time, "2026-12-24T01:28Z");
  assert.equal(result.top.length, 5);
});

test("an apogee is compared by how far it is", async () => {
  const result = await call("compare_moon_distance", {
    kind: "apogee",
    near: "2026-12-11",
  });
  assert.ok(result.top[0].distance_km > result.event.distance_km);
  assert.ok(result.previous_farther.distance_km > result.event.distance_km);
  assert.equal(result.previous_closer, undefined);
});

test("the most extreme perigee has nothing closer", async () => {
  const result = await call("compare_moon_distance", {
    kind: "perigee",
    near: "2052-12-06",
  });
  assert.equal(result.rank, 1);
  assert.equal(result.previous_closer, null);
  assert.equal(result.next_closer, null);
});

test("comparing an event outside the comparison years is an error", async () => {
  await fails("compare_moon_distance", {
    kind: "perigee",
    near: "2026-12-24",
    from: "1990-01-01",
    to: "2000-01-01",
  });
});

test("answers work, and links open, at both ends of the supported years", async () => {
  for (const time of ["1950-01-01T00:00:00Z", "2100-12-31T23:59:00Z"]) {
    const { orbit_url } = await call("get_moon", { time });
    assert.ok(parseOrbitSearch(new URL(orbit_url).search, NOW).ok, orbit_url);
  }
  await call("find_moon_events", { start: "2100-01-01", end: "2101-01-01" });
});

for (const [name, tool, args] of [
  ["a day that does not exist", "get_moon", { time: "2026-02-30" }],
  ["a time without an offset", "get_moon", { time: "2026-02-20T10:00:00" }],
  ["a year before 1950", "get_moon", { time: "1949-12-31" }],
  ["a year after 2100", "get_sun", { time: "2101-01-01" }],
  [
    "a reversed range",
    "find_moon_events",
    { start: "2026-02-01", end: "2026-01-01" },
  ],
  [
    "more than a year of Moon events",
    "find_moon_events",
    { start: "2025-01-01", end: "2026-02-01" },
  ],
  [
    "more than ten years of eclipses",
    "find_eclipses",
    { start: "2000-01-01", end: "2011-01-01" },
  ],
  [
    "more than 31 days of rise and set",
    "find_rise_set",
    {
      body: "sun",
      start: "2026-01-01",
      end: "2026-03-01",
      latitude_deg: 0,
      longitude_deg: 0,
    },
  ],
  [
    "a latitude past the pole",
    "get_moon",
    { latitude_deg: 91, longitude_deg: 0 },
  ],
  ["an unknown argument", "get_moon", { date: "2026-01-01" }],
] as const) {
  test(`refuses ${name}`, async () => {
    assert.ok((await fails(tool, args)).length > 10);
  });
}

test("a time from one answer can be passed to the next tool", async () => {
  const { event } = await call("compare_moon_distance", {
    kind: "perigee",
    near: "2026-12-24",
  });
  const moon = await call("get_moon", { time: event.time });
  assert.equal(moon.time, event.time);
  assert.equal(moon.distance_km, event.distance_km);
});

test("a bad time gets an answer that says how to write one", async () => {
  for (const time of [
    "yesterday",
    "2026-02-30",
    "2026-02-30T00:00Z",
    "2026-13-01",
    "2026-12-24T25:00Z",
    "2026-12-24T08:32",
    "2026-12-24T08:32+25:00",
    "",
  ])
    assert.match(await fails("get_moon", { time }), /2026-12-24T08:32Z/, time);
});

// perihelion and aphelion: seasons-2026.json from the US Naval Observatory.
// Almanac's times for these are up to 121 minutes from published ones.
test("perihelion and aphelion are within the stated two hours", async () => {
  const { events, accuracy } = await call("find_seasons", {
    start: "2026-01-01",
    end: "2027-01-01",
  });
  const time = (kind: string) => events.find((e: Json) => e.kind === kind).time;
  assert.ok(minutesApart(time("perihelion"), "2026-01-03T17:15Z") <= 121);
  assert.ok(minutesApart(time("aphelion"), "2026-07-06T17:30Z") <= 121);
  assert.match(accuracy, /two hours/);
});

test("a low polar Sun or Moon is not reported as down", async () => {
  for (const [latitude_deg, longitude_deg, start, end] of [
    [82.683, 59.024, "2041-04-05T21:00Z", "2041-04-06T21:00Z"],
    [78.22, 15.65, "2027-04-18T23:00Z", "2027-04-19T23:00Z"],
  ] as const) {
    const args = { body: "sun", latitude_deg, longitude_deg, start, end };
    const { events, note } = await call("find_rise_set", args);
    assert.deepEqual(events, []);
    assert.match(note, /above the horizon/);
  }
});

test("every quiet polar day agrees with where the Sun or Moon goes", async () => {
  const place = { latitude_deg: 80, longitude_deg: 15 };
  let quiet = 0;
  for (let day = Date.UTC(2026, 0, 1); day < Date.UTC(2027, 0, 1); day += 864e5)
    for (const body of ["sun", "moon"]) {
      const at = (hours: number) => new Date(day + hours * 36e5).toISOString();
      const { note } = await call("find_rise_set", {
        ...place,
        body,
        start: at(0),
        end: at(24),
      });
      if (!note) continue;
      quiet++;
      const heights = [];
      for (let hour = 0; hour < 24; hour += 3)
        heights.push(
          (await call(`get_${body}`, { ...place, time: at(hour) }))
            .altitude_deg,
        );
      const extreme = heights.reduce((a, b) =>
        Math.abs(b) > Math.abs(a) ? b : a,
      );
      assert.match(note, extreme > 0 ? /above/ : /below/, `${body} ${at(0)}`);
    }
  assert.ok(quiet > 200);
});

test("an eclipse at a place says which parts can be seen", async () => {
  const span = { start: "2026-08-01", end: "2026-09-01" };
  const tirana = await call("find_eclipses", {
    ...span,
    latitude_deg: 41.3,
    longitude_deg: 19.8,
  });
  assert.equal(tirana.solar[0].sun_up_at_peak, false);
  const east = await call("find_eclipses", {
    ...span,
    latitude_deg: 41.3,
    longitude_deg: 30,
  });
  assert.equal(east.lunar[0].visible_at_peak, false);
  assert.ok(east.lunar[0].moon_up_at.includes("partial_begins"));
  assert.ok(!east.lunar[0].moon_up_at.includes("partial_ends"));
});

test("a reported time matches its link and stays in the supported years", async () => {
  const moon = await call("get_moon", { time: "2026-12-24T08:32:45Z" });
  assert.equal(moon.time, "2026-12-24T08:32Z");
  assert.match(moon.orbit_url, /at=2026-12-24T08:32Z$/);
  const last = await call("get_moon", { time: "2100-12-31T23:59:59Z" });
  assert.ok(await call("get_moon", { time: last.time }));
});

test("a link for a range under a minute opens", async () => {
  const { orbit_url } = await call("find_moon_events", {
    start: "2026-12-24T08:32:10Z",
    end: "2026-12-24T08:32:50Z",
  });
  assert.ok(parseOrbitSearch(new URL(orbit_url).search, NOW).ok, orbit_url);
});
