import { test } from "node:test";
import assert from "node:assert/strict";
import {
  moonApsides,
  moonPosition,
  searchMoonPhases,
  sunPosition,
} from "@openwaters/almanac";
import {
  apsisLabels,
  eclipticLongitudeDeg,
  lastInstant,
  orbitPoint,
  orbitSamples,
  timeAtAngle,
} from "./orbitData.ts";
import { orbitUrl, parseOrbitSearch } from "./orbitUrl.ts";

const range = {
  from: new Date("2026-12-10T00:00:00Z"),
  to: new Date("2027-01-07T00:00:00Z"),
};
const turn = (degrees: number) => ((degrees % 360) + 360) % 360;
/** Smallest angle between two directions. */
const apart = (a: number, b: number) => Math.abs(turn(a - b + 180) - 180);

// A phase is defined by the Moon's ecliptic longitude from the Sun, so the phase
// search checks the conversion from right ascension and declination.
test("the Moon is 0, 90, 180 and 270 degrees from the Sun at its phases", () => {
  const angle = { new: 0, firstQuarter: 90, full: 180, lastQuarter: 270 };
  for (const year of [1950, 2026, 2100]) {
    const phases = searchMoonPhases(
      new Date(Date.UTC(year, 0, 1)),
      new Date(Date.UTC(year + 1, 0, 1)),
    );
    assert.ok(phases.length >= 48);
    for (const { time, phase } of phases) {
      const moon = moonPosition(time);
      const sun = sunPosition(time);
      const separation =
        eclipticLongitudeDeg(moon.raDeg, moon.decDeg, time) -
        eclipticLongitudeDeg(sun.raDeg, sun.decDeg, time);
      assert.ok(
        apart(separation, angle[phase]) < 0.02,
        `${phase} ${time.toISOString()} ${separation}`,
      );
    }
  }
});

test("the drawn radius is the real distance", () => {
  for (const point of orbitSamples(range)) {
    assert.ok(
      Math.abs(Math.hypot(point.x, point.y) - point.distanceKm / 1000) < 1e-9,
    );
  }
});

test("the Moon goes counterclockwise as drawn", () => {
  const samples = orbitSamples(range);
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]!;
    const b = samples[i]!;
    // y points down in SVG, so counterclockwise is a negative cross product.
    assert.ok(a.x * b.y - a.y * b.x < 0);
  }
});

test("samples cover the whole range, for a day and for a year", () => {
  for (const to of ["2026-12-11", "2027-12-10"]) {
    const samples = orbitSamples({ from: range.from, to: new Date(to) });
    assert.equal(samples[0]!.time, range.from.getTime());
    assert.equal(samples.at(-1)!.time, new Date(to).getTime() - 1000);
    assert.ok(samples.length <= 2500);
  }
});

test("a range ending at the last supported instant still draws", () => {
  const samples = orbitSamples({
    from: new Date("2100-12-20T00:00:00Z"),
    to: new Date("2101-01-01T00:00:00Z"),
  });
  assert.ok(samples.at(-1)!.time < Date.UTC(2101, 0, 1));
});

test("the closest drawn point is at the perigee", () => {
  const perigee = moonApsides(range.from, range.to).find(
    (apsis) => apsis.kind === "perigee",
  )!;
  const nearest = orbitSamples(range).reduce((a, b) =>
    b.distanceKm < a.distanceKm ? b : a,
  );
  assert.ok(Math.abs(nearest.time - perigee.time.getTime()) < 2 * 3_600_000);
});

test("two apogees in one range share a label, and the perigee keeps its own", () => {
  const apsides = moonApsides(
    new Date("2026-12-11T00:00:00Z"),
    new Date("2027-01-08T00:00:00Z"),
  ).map(({ time, kind }) => ({ time: time.getTime(), apsis: kind }));
  assert.deepEqual(
    apsides.map(({ apsis }) => apsis),
    ["apogee", "perigee", "apogee"],
  );
  const labels = apsisLabels(apsides, 100);
  assert.deepEqual(
    labels.map(({ events }) => events),
    [[apsides[0], apsides[2]], [apsides[1]]],
  );
  // The shared label sits on the orbit, between its two dots.
  const [first, last] = [apsides[0]!, apsides[2]!].map((e) =>
    orbitPoint(e.time),
  );
  const { x, y } = labels[0]!;
  assert.ok(Math.abs(Math.hypot(x, y) - 406.5) < 1);
  assert.ok(
    x >= Math.min(first!.x, last!.x) && x <= Math.max(first!.x, last!.x),
  );
  // With no reach, every dot is labelled separately.
  assert.equal(apsisLabels(apsides, 0).length, 3);
});

test("dragging the Moon finds the time nearest the current one", () => {
  const samples = orbitSamples({
    from: range.from,
    to: new Date("2027-03-10T00:00:00Z"),
  });
  const at = Date.UTC(2027, 0, 20);
  const target = orbitPoint(at + 2 * 86_400_000);
  const found = timeAtAngle(samples, target.longitudeDeg, at);
  assert.ok(Math.abs(found - target.time) < 3 * 3_600_000);
});

test("the page's last moment makes a link the page accepts", () => {
  for (const [from, to] of [
    ["2026-12-10T00:00:00Z", "2027-01-07T00:00:00Z"],
    ["2026-12-24T08:32:10Z", "2026-12-24T08:32:11Z"],
    ["2100-12-10T00:00:00Z", "2101-01-01T00:00:00Z"],
  ] as const) {
    const edge = { from: new Date(from), to: new Date(to) };
    const link = orbitUrl({ ...edge, at: new Date(lastInstant(edge)) });
    assert.ok(parseOrbitSearch(new URL(link).search, new Date()).ok, link);
    assert.ok(orbitSamples(edge).every((p) => Number.isFinite(p.x)));
  }
});

test("a click finds a point anywhere on the orbit, but a drag stays close", () => {
  const month = {
    from: new Date("2027-01-07T00:00:00Z"),
    to: new Date("2027-02-04T00:00:00Z"),
  };
  const samples = orbitSamples(month);
  const start = month.from.getTime();
  const target = orbitPoint(Date.UTC(2027, 0, 27));
  const clicked = timeAtAngle(samples, target.longitudeDeg, start);
  assert.ok(Math.abs(clicked - target.time) < 2 * 3_600_000);
  const dragged = timeAtAngle(samples, target.longitudeDeg, start, 14);
  assert.ok(dragged - start <= 14 * 86_400_000);
});
