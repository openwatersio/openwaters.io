import assert from "node:assert/strict";
import { test } from "node:test";

import {
  pageProject,
  promotedAnnouncement,
  type Promotable,
} from "./announcement-chip.ts";

const now = Date.parse("2026-12-20T00:00:00Z");

const announcement = (
  id: string,
  data: Partial<Promotable["data"]> = {},
): Promotable => ({
  id,
  data: {
    date: new Date("2026-12-17"),
    draft: false,
    projects: [],
    promoteUntil: new Date("2027-02-01"),
    ...data,
  },
});

const pick = (
  items: Promotable[],
  pathname: string,
  includeUnpublished = false,
) => promotedAnnouncement(items, { pathname, now, includeUnpublished })?.id;

test("pageProject maps each section to its project", () => {
  assert.equal(pageProject("/ais/"), "ais");
  assert.equal(pageProject("/ais/pricing/"), "ais");
  assert.equal(pageProject("/api/ais/"), "ais");
  assert.equal(pageProject("/updates/ais/"), "ais");
  assert.equal(pageProject("/tides/database/"), "tides");
  assert.equal(pageProject("/api/currents/"), "tides");
  assert.equal(pageProject("/charts/seamap/"), "charts");
  assert.equal(pageProject("/bathymetry/crowd-depth/"), "charts");
  assert.equal(pageProject("/sky/moon/"), "sky");
  assert.equal(pageProject("/sky"), "sky");
});

test("pageProject leaves general pages unassigned", () => {
  assert.equal(pageProject("/"), undefined);
  assert.equal(pageProject("/about/"), undefined);
  assert.equal(pageProject("/api/"), undefined);
  assert.equal(pageProject("/updates/"), undefined);
  assert.equal(pageProject("/aisles/"), undefined);
});

test("a project's announcement shows only in that project", () => {
  const items = [announcement("ais-news", { projects: ["ais"] })];
  assert.equal(pick(items, "/ais/"), "ais-news");
  assert.equal(pick(items, "/api/ais/"), "ais-news");
  assert.equal(pick(items, "/tides/en/"), undefined);
  assert.equal(pick(items, "/"), undefined);
});

test("a sitewide announcement shows everywhere", () => {
  const items = [announcement("all")];
  assert.equal(pick(items, "/"), "all");
  assert.equal(pick(items, "/sky/"), "all");
});

test("drafts, future, unpromoted, and expired announcements are left out", () => {
  const items = [
    announcement("draft", { draft: true }),
    announcement("future", { date: new Date("2027-01-05") }),
    announcement("unpromoted", { promoteUntil: undefined }),
    announcement("expired", { promoteUntil: new Date("2026-12-19") }),
  ];
  assert.equal(pick(items, "/"), undefined);
});

test("dev counts drafts and future announcements, but not expired ones", () => {
  assert.equal(
    pick([announcement("draft", { draft: true })], "/", true),
    "draft",
  );
  assert.equal(
    pick(
      [announcement("expired", { promoteUntil: new Date("2026-12-19") })],
      "/",
      true,
    ),
    undefined,
  );
});

test("promotion ends at the start of the promoteUntil date", () => {
  const items = [announcement("a", { promoteUntil: new Date("2026-12-20") })];
  assert.equal(pick(items, "/"), undefined);
});

test("the newest announcement of a scope wins", () => {
  const items = [
    announcement("older", { date: new Date("2026-12-01") }),
    announcement("newer", { date: new Date("2026-12-10") }),
  ];
  assert.equal(pick(items, "/"), "newer");
});

test("a project's announcement beats a sitewide one, even a newer one", () => {
  for (const date of ["2026-12-17", "2026-12-18"]) {
    const items = [
      announcement("all", { date: new Date(date) }),
      announcement("ais-news", { projects: ["ais"] }),
    ];
    assert.equal(pick(items, "/ais/"), "ais-news", date);
    assert.equal(pick(items, "/"), "all", date);
    assert.equal(pick(items, "/tides/slackwater/"), "all", date);
  }
});

test("an announcement does not link to itself", () => {
  const items = [announcement("ais-news", { projects: ["ais"] })];
  assert.equal(pick(items, "/updates/ais-news/"), undefined);
  assert.equal(pick([announcement("all")], "/updates/all"), undefined);
});

test("same-day announcements of the same scope are ordered by id", () => {
  const items = [announcement("b"), announcement("a")];
  assert.equal(pick(items, "/"), "a");
  assert.equal(pick(items.reverse(), "/"), "a");
});
