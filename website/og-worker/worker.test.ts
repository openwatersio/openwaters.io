import assert from "node:assert/strict";
import test from "node:test";

const origin = process.env.TEST_OG_URL;
const render = (body: unknown) =>
  fetch(new URL("/render", origin), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

async function png(body: unknown) {
  const response = await render(body);
  assert.equal(response.status, 200, await response.clone().text());
  assert.equal(response.headers.get("Content-Type"), "image/png");
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.toString("ascii", 1, 4), "PNG");
  assert.deepEqual(
    [bytes.readUInt32BE(16), bytes.readUInt32BE(20)],
    [1200, 630],
  );
  return bytes;
}

test(
  "renders the site's card, AIS stats, and optional chart artwork",
  { skip: !origin },
  async () => {
    const site = {
      title: "Open Waters",
      description: "Marine software and data",
    };
    const ais = {
      layout: "ais",
      title: "Digitraffic",
      stats: [{ value: "12", label: "vessels" }],
    };
    const chart =
      '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220"><path stroke="#ed3921" stroke-width="16" d="M0 200L100 60L200 140L300 40L420 160" fill="none"/></svg>';
    const [plain, stats, artwork, changedArtwork] = await Promise.all([
      png(site),
      png(ais),
      png({ ...site, artwork: chart }),
      png({ ...site, artwork: chart.replace("#ed3921", "#38bdf8") }),
    ]);
    assert.notDeepEqual(plain, stats);
    assert.notDeepEqual(plain, artwork);
    assert.notDeepEqual(artwork, changedArtwork);
    const slackwater = { site: "slackwater", title: "Seattle" };
    const raster = await png({
      ...slackwater,
      artwork: `data:image/png;base64,${artwork.toString("base64")}`,
    });
    assert.notDeepEqual(raster, await png(slackwater));
  },
);

test(
  "rejects remote assets and invalid payloads",
  { skip: !origin },
  async () => {
    assert.equal(
      (
        await render({
          title: "Test",
          artwork: "https://example.com/chart.svg",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await render({
          title: "Test",
          background: "https://example.com/photo.jpg",
        })
      ).status,
      400,
    );
    assert.equal(
      (await render({ title: "Test", layout: "unknown" })).status,
      400,
    );
    assert.equal((await render(null)).status, 400);
    assert.equal(
      (await render({ title: "Test", artwork: "x".repeat(3_000_000) })).status,
      413,
    );
  },
);
