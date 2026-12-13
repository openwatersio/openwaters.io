import { test } from "node:test";
import assert from "node:assert/strict";
import {
  planetHeliocentricAlignment,
  planetHeliocentricPosition,
} from "@openwaters/almanac";
import {
  alignmentSector,
  SOLAR_GROUPS,
  solarSystemPositions,
} from "./solarSystemData.ts";

test("date jumps select all eight planets or the inner four at the sampled spreads", () => {
  const groups = SOLAR_GROUPS.map(({ planets, time }) => [
    new Date(time).toISOString(),
    planets.join(","),
    planetHeliocentricAlignment(planets, new Date(time)).spreadDeg.toFixed(1),
  ]);
  assert.deepEqual(groups, [
    [
      "2036-01-12T00:00:00.000Z",
      "mercury,venus,earth,mars,jupiter,saturn,uranus,neptune",
      "111.2",
    ],
    ["2037-12-08T00:00:00.000Z", "mercury,venus,earth,mars", "16.1"],
  ]);
});

test("orbital markers use the fixed J2000 ecliptic projection", () => {
  const time = new Date("2037-12-08T00:00:00Z");
  const tilt = (84381.406 / 3600) * (Math.PI / 180);
  for (const p of solarSystemPositions(time)) {
    const v = planetHeliocentricPosition(p.id, time);
    const y = v.yAu * Math.cos(tilt) + v.zAu * Math.sin(tilt);
    assert.ok(Math.abs(Math.atan2(p.y, p.x) - Math.atan2(y, v.xAu)) < 1e-12);
  }
});

test("a single longitude draws a ray from the Sun", () => {
  assert.equal(
    alignmentSector({ spreadDeg: 0, startLongitudeDeg: 0, endLongitudeDeg: 0 }),
    "M 0 0 L 325 0",
  );
});

test("the SVG sector crosses zero counterclockwise and keeps arcs over 180°", () => {
  for (const [date, large, first, last] of [
    ["2035-12-27", 0, "venus", "saturn"],
    ["2026-01-01", 1, "mercury", "jupiter"],
  ] as const) {
    const time = new Date(date);
    const positions = solarSystemPositions(time);
    const arc = planetHeliocentricAlignment(
      positions.map((p) => p.id),
      time,
    );
    assert.ok(arc.startLongitudeDeg > arc.endLongitudeDeg);
    const [ray, curve] = alignmentSector(arc).split(" A ");
    const [x1, y1] = ray!.split(" ").slice(-2).map(Number);
    const [rx, ry, rotation, largeArc, sweep, x2, y2] = curve!
      .split(" ")
      .map(Number);
    assert.deepEqual(
      [rx, ry, rotation, largeArc, sweep],
      [325, 325, 0, large, 0],
    );
    for (const [id, x, y] of [
      [first, x1, y1],
      [last, x2, y2],
    ] as const) {
      const p = positions.find((planet) => planet.id === id)!;
      assert.ok(
        Math.hypot(x! / 325 - p.x / p.radius, y! / 325 + p.y / p.radius) <
          1e-12,
      );
    }
  }
});

test("eight planets stay on readable orbit guides at both slider boundaries", () => {
  for (const date of ["2026-01-01", "2056-01-01"]) {
    const positions = solarSystemPositions(new Date(`${date}T00:00:00Z`));
    assert.equal(positions.length, 8);
    for (const p of positions) {
      assert.ok(Math.abs(Math.hypot(p.x, p.y) - p.radius) < 1e-8);
      assert.ok(Number.isFinite(p.distanceAu) && p.distanceAu > 0);
    }
  }
});
test("Mercury makes four revolutions while Earth makes one and Saturn barely turns in a year", () => {
  const turns = Array(8).fill(0);
  let previous = solarSystemPositions(new Date(Date.UTC(2026, 0, 1))).map((p) =>
    Math.atan2(p.y, p.x),
  );
  for (let day = 3; day <= 366; day += 3) {
    const angles = solarSystemPositions(
      new Date(Date.UTC(2026, 0, 1 + day)),
    ).map((p) => Math.atan2(p.y, p.x));
    angles.forEach((angle, i) => {
      const delta = angle - previous[i]!;
      turns[i] += Math.atan2(Math.sin(delta), Math.cos(delta)) / (2 * Math.PI);
    });
    previous = angles;
  }
  assert.ok(turns[0] > 4 && turns[0] < 4.3);
  assert.ok(turns[2] > 0.99 && turns[2] < 1.02);
  assert.ok(turns[5] > 0 && turns[5] < 0.05);
  // Uranus takes 84 years and Neptune 165: about 1/84 and 1/165 of a turn.
  assert.ok(turns[6] > 0.01 && turns[6] < 0.015);
  assert.ok(turns[7] > 0.005 && turns[7] < 0.008);
});
