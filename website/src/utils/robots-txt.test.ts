import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const robots = readFileSync(new URL("../../public/robots.txt", import.meta.url), "utf8");

test("robots.txt lists the station sitemaps", () => {
  const lines = robots.split("\n");
  assert.ok(lines.includes("Sitemap: https://openwaters.io/tides/en/sitemap.xml"));
  assert.ok(lines.includes("Sitemap: https://openwaters.io/currents/en/sitemap.xml"));
});
