import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const robots = readFileSync(new URL("../../public/robots.txt", import.meta.url), "utf8");

test("robots.txt lists the station sitemaps", () => {
  const lines = robots.split("\n");
  assert.deepEqual(lines.filter((line) => line.startsWith("Sitemap:")), [
    "Sitemap: https://openwaters.io/sitemap-index.xml",
    "Sitemap: https://openwaters.io/ais/sitemap.xml",
  ]);
});
