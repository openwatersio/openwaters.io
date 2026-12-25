import { test } from "node:test";
import assert from "node:assert/strict";
import { orbitRangeAround, orbitUrl, parseOrbitSearch } from "./orbitUrl.ts";

const NOW = new Date("2026-12-24T18:00:00Z");
const parse = (search: string) => parseOrbitSearch(search, NOW);
const range = (search: string) => {
  const result = parse(search);
  assert.ok(result.ok, `${search} should parse`);
  return {
    from: result.range.from.toISOString(),
    to: result.range.to.toISOString(),
    at: result.range.at?.toISOString(),
  };
};

// Shared links depend on this exact shape. Changing it breaks them.
test("a perigee links to the four weeks around it", () => {
  assert.equal(
    orbitUrl(orbitRangeAround(new Date("2026-12-24T08:32:10Z"))),
    "https://openwaters.io/sky/moon/orbit/?from=2026-12-10&to=2027-01-07&at=2026-12-24T08:32Z",
  );
});

test("a range without a highlighted instant leaves out at", () => {
  assert.equal(
    orbitUrl({
      from: new Date("2026-12-01T00:00:00Z"),
      to: new Date("2027-01-01T06:30:00Z"),
    }),
    "https://openwaters.io/sky/moon/orbit/?from=2026-12-01&to=2027-01-01T06:30Z",
  );
});

test("every link the builder makes parses back to the same range", () => {
  for (const at of [
    "1950-01-01T00:00:00Z",
    "1950-01-03T12:34:00Z",
    "2024-02-29T23:59:00Z",
    "2026-12-24T08:32:00Z",
    "2100-12-31T23:59:59.999Z",
  ]) {
    const built = orbitRangeAround(new Date(at));
    const parsed = parse(new URL(orbitUrl(built)).search);
    assert.ok(parsed.ok, at);
    assert.deepEqual(parsed.range, built, at);
  }
});

test("ranges are clamped to the years Almanac covers", () => {
  assert.equal(
    orbitRangeAround(new Date("1950-01-03T12:00:00Z")).from.toISOString(),
    "1950-01-01T00:00:00.000Z",
  );
  assert.equal(
    orbitRangeAround(new Date("2100-12-31T12:00:00Z")).to.toISOString(),
    "2101-01-01T00:00:00.000Z",
  );
});

test("no parameters shows the four weeks around now", () => {
  assert.deepEqual(range(""), {
    from: "2026-12-10T00:00:00.000Z",
    to: "2027-01-07T00:00:00.000Z",
    at: undefined,
  });
  assert.deepEqual(range("?utm_source=x"), range(""));
});

test("at alone shows the four weeks around it", () => {
  assert.deepEqual(range("?at=2023-01-21T20:57Z"), {
    from: "2023-01-07T00:00:00.000Z",
    to: "2023-02-04T00:00:00.000Z",
    at: "2023-01-21T20:57:00.000Z",
  });
});

test("a year is allowed, including a leap year", () => {
  assert.ok(parse("?from=2024-01-01&to=2025-01-01").ok);
});

for (const [name, search] of [
  ["only from", "?from=2026-12-10"],
  ["only to", "?to=2026-12-10"],
  ["reversed", "?from=2027-01-07&to=2026-12-10"],
  ["empty range", "?from=2026-12-10&to=2026-12-10"],
  ["over a year", "?from=2024-01-01&to=2025-01-02"],
  ["before 1950", "?from=1949-12-31&to=1950-02-01"],
  ["after 2100", "?from=2100-12-01&to=2101-01-02"],
  ["day that does not exist", "?from=2026-02-30&to=2026-03-20"],
  ["hour that does not exist", "?from=2026-02-01T24:00Z&to=2026-03-20"],
  ["no UTC marker", "?from=2026-12-10T00:00&to=2027-01-07"],
  ["words", "?from=yesterday&to=today"],
  ["empty value", "?from=&to="],
  ["at outside the range", "?from=2026-12-10&to=2027-01-07&at=2027-01-07"],
  ["at outside the years covered", "?at=2101-01-01"],
  ["repeated", "?from=2026-12-10&from=2026-12-11&to=2027-01-07"],
] as const) {
  test(`rejects a link with ${name}`, () => {
    const result = parse(search);
    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.message.length > 0);
  });
}

test("seconds survive, so a short range does not collapse", () => {
  const built = {
    from: new Date("2026-12-24T08:32:10Z"),
    to: new Date("2026-12-24T08:32:50Z"),
  };
  const parsed = parse(new URL(orbitUrl(built)).search);
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.range, built);
});
