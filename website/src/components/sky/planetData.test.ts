import { test } from "node:test";
import assert from "node:assert/strict";
import {
  paradeTimes,
  planetNight,
  wanderTrack,
  WANDER_EXAMPLES,
} from "./planetData.ts";

const salish = {
  label: "Salish Sea",
  lat: 48.5,
  lon: -123,
  tz: "America/Vancouver",
};
test("window labels distinguish the repeated hour, short windows and local midnight", () => {
  function label(start: string, end: string) {
    return paradeTimes(
      { startUtc: new Date(start), endUtc: new Date(end) },
      "America/New_York",
      "en-US",
    );
  }
  assert.match(
    label("2026-11-01T05:50Z", "2026-11-01T06:10Z"),
    /1:50.*EDT.*1:10.*EST/,
  );
  assert.match(
    label("2026-02-28T20:05:01Z", "2026-02-28T20:05:32Z"),
    /3:05:01.*3:05:32/,
  );
  assert.match(
    label("2026-03-01T04:30Z", "2026-03-01T05:30Z"),
    /Feb 28.*Mar 1/,
  );
});
test("the Salish Sea evening of February 28 has six planets only in early twilight", () => {
  const night = planetNight("2026-02-28", salish);
  const parades = night.parades(6);
  assert.equal(parades.length, 1);
  const window = parades[0]!;
  assert.ok(window.startUtc >= night.start && window.endUtc <= night.end);
  // JPL Horizons, airless topocentric altitudes at 123° W, 48.5° N, 0 m.
  // Interpolate the one-minute grid at −6° for the Sun (10) and −34′ for Venus (299).
  // https://ssd.jpl.nasa.gov/horizons/app.html
  const civilDusk =
    +night.start + night.bands.find((b) => b.stage === 2)!.from * 3_600_000;
  assert.ok(Math.abs(civilDusk - +window.startUtc) < 1000);
  assert.ok(
    Math.abs(+window.startUtc - Date.parse("2026-03-01T02:26:08.542Z")) <
      60_000,
  );
  assert.ok(
    Math.abs(+window.endUtc - Date.parse("2026-03-01T02:59:53.766Z")) < 60_000,
  );
  assert.deepEqual(
    window.planets.map((p) => p.planet),
    ["mercury", "venus", "jupiter", "saturn", "uranus", "neptune"],
  );
  assert.deepEqual(night.parades(6, -12), []);
  assert.deepEqual(night.parades(7), []);
  const sydney = {
    label: "Sydney",
    lat: -33.87,
    lon: 151.21,
    tz: "Australia/Sydney",
  };
  assert.deepEqual(planetNight("2026-02-28", sydney).parades(6), []);
  const august = planetNight("2026-08-11", sydney).parades(6);
  assert.equal(august.length, 1);
  assert.equal(
    august[0]!.representativeTime.toLocaleDateString("en-CA", {
      timeZone: sydney.tz,
    }),
    "2026-08-12",
  );
});
test("the selected evening follows the calendar in UTC+14, not the longitude", () => {
  const place = {
    label: "Kiritimati",
    lat: 1.87,
    lon: -157.4,
    tz: "Pacific/Kiritimati",
  };
  const night = planetNight("2026-02-28", place);
  assert.equal(
    night.start.toLocaleDateString("en-CA", { timeZone: place.tz }),
    "2026-02-28",
  );
  assert.equal(
    night
      .parades(6)[0]!
      .startUtc.toLocaleDateString("en-CA", { timeZone: place.tz }),
    "2026-02-28",
  );
  assert.throws(
    () => planetNight("2011-12-30", { ...place, tz: "Pacific/Apia" }),
    RangeError,
  );
});
test("a sunset before noon in Tromsø starts the night", () => {
  const place = { label: "Tromsø", lat: 69.65, lon: 18.96, tz: "Europe/Oslo" };
  const night = planetNight("2026-11-27", place);
  assert.ok(
    Math.abs(+night.start - Date.parse("2026-11-27T10:42:15Z")) < 60_000,
  );
  assert.doesNotMatch(night.polar, /no sunset/);
  assert.equal(planetNight("2026-02-28", place).parades(6).length, 1);
});
test("a device zone far from the location can skip a solar transit", () => {
  const place = { label: "Fiji", lat: -18, lon: 178.4, tz: "UTC" };
  assert.throws(
    () => planetNight("2026-12-12", place),
    /No solar noon.*UTC.*device time zone/,
  );
});
test("a sunset after midnight belongs to the previous evening", () => {
  // JPL Horizons Sun (10), observer at sea level, one-minute AIRLESS samples.
  // Interpolate center elevation + semidiameter + 34′ to zero at sunset.
  // https://ssd.jpl.nasa.gov/api/horizons.api (quantities 4, 13, 20).
  for (const [label, lat, lon, tz, date, expected] of [
    [
      "Fairbanks",
      64.84,
      -147.72,
      "America/Anchorage",
      "2026-06-21",
      "2026-06-22T00:47:39.960-08:00",
    ],
    [
      "Reykjavík",
      64.15,
      -21.94,
      "Atlantic/Reykjavik",
      "2026-06-21",
      "2026-06-22T00:03:55.110Z",
    ],
    [
      "Tromsø",
      69.65,
      18.96,
      "Europe/Oslo",
      "2026-05-17",
      "2026-05-18T00:27:36.510+02:00",
    ],
  ] as const) {
    const night = planetNight(date, { label, lat, lon, tz });
    assert.ok(Math.abs(+night.start - Date.parse(expected)) < 60_000, label);
    assert.equal(night.polar, "");
    assert.ok(night.end > night.start);
  }
});
test("polar twilight can last the full 24 hours without a crossing", () => {
  const night = planetNight("2026-02-28", {
    label: "Arctic",
    lat: 89.99,
    lon: 0,
    tz: "UTC",
  });
  assert.deepEqual(night.bands, [{ from: 0, to: 24, stage: 2 }]);
  assert.deepEqual(night.parades(3, -12), []);
});
test("each parade stays in the plotted night, including the short one before dawn", () => {
  const night = planetNight("2026-12-13", salish);
  const parades = night.parades(4);
  assert.equal(parades.length, 3);
  let previous = night.start;
  for (const w of parades) {
    assert.ok(previous <= w.startUtc && w.endUtc <= night.end);
    assert.ok(
      w.startUtc <= w.representativeTime && w.representativeTime < w.endUtc,
    );
    assert.ok(w.planets.length >= 4);
    previous = w.endUtc;
  }
  const last = parades.at(-1)!;
  assert.ok(+last.endUtc - +last.startUtc < 10 * 60_000);
});
test("night spans sunset to the following sunrise with finite planet samples", () => {
  const night = planetNight("2026-10-09", salish);
  assert.equal(night.polar, "");
  assert.ok(night.end > night.start);
  assert.equal(
    night.start.toLocaleDateString("en-CA", { timeZone: salish.tz }),
    "2026-10-09",
  );
  assert.ok(Math.abs(night.samples[0]!.sun) < 2);
  assert.ok(Math.abs(night.samples.at(-1)!.sun) < 2);
  assert.ok(
    night.samples.every(
      (s) => s.altitudes.length === 7 && s.altitudes.every(Number.isFinite),
    ),
  );
  // Uranus and Neptune each get a track and an event search.
  assert.equal(night.events.length, 7);
});
test("polar daylight gives an explicit full-day fallback; invalid dates fail", () => {
  const night = planetNight("2026-06-21", {
    label: "Tromsø",
    lat: 69.65,
    lon: 18.96,
    tz: "Europe/Oslo",
  });
  assert.equal(night.polar, "The Sun stays above the horizon.");
  assert.deepEqual(night.parades(4), []);
  assert.equal(night.end.getTime() - night.start.getTime(), 86400000);
  for (const date of ["", "2026-02-30", "1949-12-31"])
    assert.throws(() => planetNight(date, salish), RangeError);
});
test("every preset includes direct and retrograde motion with continuous right ascension", () => {
  for (const planet of Object.keys(
    WANDER_EXAMPLES,
  ) as (keyof typeof WANDER_EXAMPLES)[]) {
    const track = wanderTrack(planet);
    const deltas = track.slice(1).map((p, i) => p.ra - track[i]!.ra);
    assert.ok(
      deltas.some((d) => d < 0),
      planet,
    );
    assert.ok(
      deltas.some((d) => d > 0),
      planet,
    );
    assert.ok(
      deltas.every((d) => Math.abs(d) < 2),
      planet,
    );
  }
});
