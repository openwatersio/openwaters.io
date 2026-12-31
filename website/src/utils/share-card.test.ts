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
    url.searchParams.set("background", "ais");
    const ais = await fetch(url);
    assert.equal(ais.status, 200);
    const aisPng = Buffer.from(await ais.arrayBuffer());
    assert.deepEqual(
      [aisPng.readUInt32BE(16), aisPng.readUInt32BE(20)],
      [1200, 630],
    );
    assert.notDeepEqual(aisPng, png);
    url.searchParams.set("background", "unknown");
    assert.equal((await fetch(url)).status, 400);
    url.searchParams.delete("background");
    url.searchParams.set("title", "x".repeat(201));
    assert.equal((await fetch(url)).status, 400);
  },
);

test(
  "page metadata uses its own renderer and retains canonical URLs",
  { skip: !site },
  async () => {
    const response = await fetch(new URL("/api/ais/", site));
    assert.equal(response.status, 200);
    const html = await response.text();
    const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert.ok(image);
    const url = new URL(image.replaceAll("&amp;", "&"));
    assert.equal(url.origin, new URL(site!).origin);
    assert.equal(url.pathname, "/share-card");
    assert.equal(url.searchParams.get("background"), "ais");
    assert.equal(url.searchParams.get("title"), "Open Waters AIS API");
    assert.equal(
      html.match(/name="twitter:image" content="([^"]+)"/)?.[1],
      image,
    );
    assert.match(
      html,
      /rel="canonical" href="https:\/\/openwaters\.io\/api\/ais\/"/,
    );
    const card = await fetch(url, { headers: { Accept: "image/png" } });
    assert.equal(card.status, 200);
    assert.equal(card.headers.get("content-type"), "image/png");
  },
);
