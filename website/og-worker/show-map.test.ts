import assert from "node:assert/strict";
import test from "node:test";
import { showMap } from "./show-map.ts";

test("chart artwork without a site keeps the plain dark card", () => {
  assert.equal(showMap({ artwork: "<svg/>" }), false);
});

test("an explicit background keeps the map under the artwork", () => {
  assert.equal(showMap({ artwork: "<svg/>", background: "ais" }), true);
});

test("cards without artwork keep the map, except slackwater's plain card", () => {
  assert.equal(showMap({}), true);
  assert.equal(showMap({ site: "slackwater" }), false);
  assert.equal(showMap({ site: "slackwater", background: "ais" }), true);
});
