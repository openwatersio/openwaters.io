import assert from "node:assert/strict";
import test from "node:test";

// Run against astro dev or preview with TEST_SITE_URL=http://localhost:4321.
const site = process.env.TEST_SITE_URL;
test(
  "share card renders PNG for image-only clients and bounds input",
  { skip: !site },
  async () => {
    const url = new URL("/share-card", site);
    url.searchParams.set("title", "AIS API & marine data");
    url.searchParams.set(
      "description",
      "Live vessel positions and streaming traffic.",
    );
    const response = await fetch(url, { headers: { Accept: "image/png" } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png");
    const png = Buffer.from(await response.arrayBuffer());
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    url.searchParams.set("title", "x".repeat(201));
    assert.equal((await fetch(url)).status, 400);
  },
);
