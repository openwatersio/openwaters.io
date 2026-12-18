import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  APP_STORE_CAMPAIGN,
  APP_STORE_PROVIDER_TOKEN,
  slackwaterAppStoreLink,
  tagSlackwaterAppStoreHrefs,
} from "./app-store.ts";
import { handoff } from "./analytics.ts";
import { localizeImages } from "./changelog.ts";
import { md } from "./render-markdown.ts";

const root = new URL("..", import.meta.url).pathname;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(astro|ts|tsx|md|mdx)$/.test(entry.name) &&
      !entry.name.includes(".test.")
      ? [path]
      : [];
  });
}

test("campaign tokens stay within Apple's 30 characters", () => {
  assert.match("a".repeat(30), APP_STORE_CAMPAIGN);
  assert.doesNotMatch("a".repeat(31), APP_STORE_CAMPAIGN);
  assert.doesNotMatch("Openwaters", APP_STORE_CAMPAIGN);
  assert.throws(() => slackwaterAppStoreLink("a".repeat(31)));
});

test("every Slackwater App Store download link in the source carries the provider and a campaign token", () => {
  const found: string[] = [];
  for (const file of sources(root)) {
    // The handoff map and the release rewriter name the bare destination; neither is a link.
    if (
      file.endsWith(join("utils", "analytics.ts")) ||
      file.endsWith(join("utils", "app-store.ts"))
    )
      continue;
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(
      /https:\/\/apps\.apple\.com\/[^\s"'`)<]*id6813654837[^\s"'`)<]*/g,
    )) {
      const url = new URL(match[0]);
      // The review sheet and the review list are not downloads.
      if (url.searchParams.has("action") || url.searchParams.has("see-all"))
        continue;
      found.push(match[0]);
      assert.equal(url.searchParams.get("pt"), APP_STORE_PROVIDER_TOKEN, file);
      assert.match(url.searchParams.get("ct") ?? "", APP_STORE_CAMPAIGN, file);
    }
  }
  assert.ok(found.length >= 2, "expected the about and app pages to link");
});

test("the about and app pages link the App Store with their own campaign tokens", () => {
  const about = readFileSync(join(root, "pages/about.astro"), "utf8");
  const app = readFileSync(join(root, "pages/apps/slackwater.astro"), "utf8");
  assert.match(about, /id6813654837\?pt=128699520&ct=openwaters-about"/);
  assert.match(app, /id6813654837\?pt=128699520&ct=openwaters-app-page"/);
});

test("a release's download link gets the tagged listing and stays a recognized handoff", () => {
  const tagged = slackwaterAppStoreLink("openwaters-updates");
  assert.equal(
    tagged,
    "https://apps.apple.com/app/slackwater-tides-current/id6813654837?pt=128699520&ct=openwaters-updates",
  );
  const html = md(
    "[Update](https://apps.apple.com/app/id6813654837) or https://apps.apple.com/us/app/slackwater-tides-current/id6813654837.",
  );
  const result = tagSlackwaterAppStoreHrefs(html, "openwaters-updates");
  const hrefs = [...result.matchAll(/href="([^"]*)"/g)].map((m) =>
    m[1].replace(/&amp;/g, "&"),
  );
  assert.deepEqual(hrefs, [tagged, tagged]);
  assert.deepEqual(handoff(hrefs[0], "/updates/slackwater-for-ios-1-14-0/"), {
    name: "resource_handoff",
    props: { resource: "slackwater-app-store", action: "download" },
  });
});

test("a download link written as an image still gets tagged after the image falls back to a link", async () => {
  const html = await localizeImages(
    md("![Download](https://apps.apple.com/app/id6813654837)"),
    () => Promise.reject(new Error("host not allowed")),
  );
  assert.match(html, /<a href="https:\/\/apps\.apple\.com\/app\/id6813654837"/);
  assert.match(
    tagSlackwaterAppStoreHrefs(html, "openwaters-updates"),
    /ct=openwaters-updates/,
  );
});

test("release links that are not downloads, and code samples, are left alone", () => {
  for (const link of [
    "https://apps.apple.com/app/id6813654837?action=write-review",
    "https://apps.apple.com/app/id6813654837/?action=write-review",
    "https://apps.apple.com/ca/app/id6813654837?see-all=reviews",
    "https://apps.apple.com/app/id6813654837?pt=1&ct=mine",
    "https://apps.apple.com/app/id6813654837?mt=8",
    "https://apps.apple.com/app/id6813654837/",
    "https://apps.apple.com/app/id68136548370",
    "https://apps.apple.com/app/id1406371071",
    "https://example.com/app/id6813654837",
    "https://example.org/go?target=https://apps.apple.com/app/id6813654837",
  ]) {
    const html = md(`[x](${link})`);
    assert.equal(tagSlackwaterAppStoreHrefs(html, "c"), html, link);
  }
  const code = md(
    "```\ncurl https://apps.apple.com/app/id6813654837\n```\n\n`https://apps.apple.com/app/id6813654837`",
  );
  assert.equal(tagSlackwaterAppStoreHrefs(code, "c"), code);
});
