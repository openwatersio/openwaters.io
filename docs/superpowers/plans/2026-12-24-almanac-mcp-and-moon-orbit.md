# Almanac MCP server and Moon orbit page

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** An MCP server that answers Sun, Moon and eclipse questions from Almanac, with links to a page that draws the Moon's orbit for the time range in the answer.

**Architecture:** A stateless Streamable HTTP Worker (`mcp/`, `openwaters-sky-mcp`) sits behind the gateway at `https://api.openwaters.io/sky/mcp`. The page is a client-only React island at `/sky/moon/orbit/`. One dependency-free module in the website owns the URL format; the Worker imports it, so links and page cannot disagree.

**Tech stack:** `@openwaters/almanac` 0.16, `@modelcontextprotocol/sdk`, `zod`, Wrangler, Astro, React, `node --test`.

**Approved by Bryan on 2026-12-24:** the tool list, the URL format, code in `openwaters.io/mcp/`, and Almanac on its own endpoint. Slackwater and Stillwell will share a different one, so the Almanac tools must be importable.

**Approaches considered:** the MCP code in the almanac repository (ties a hosted service to a three-language library release); one endpoint for Almanac, Slackwater and Stillwell (mixes audiences and licensing, and tools are hard to remove later).

## Global constraints

- Supported interval: `1950-01-01T00:00Z` up to `2101-01-01T00:00Z`. Never claim "ever"; say "between 1950 and 2100".
- Moon distance tolerance is 70 km (almanac `docs/CONTRACT.md`), so two distances are ordered with confidence only when they differ by more than 140 km. Apsis times are good to 20 minutes; other event times to 60 seconds, seasons to 90.
- The model assumes a regular orbit. It can show an approach was predictable; it cannot prove stability. The tool says so.
- URL: `/sky/moon/orbit/?from=&to=&at=`, UTC, `to` exclusive, at most 366 days, `at` optional. Invalid input shows a message, never another range.
- All tools are read-only. No local stdio adapter in this version.
- Copy says "scroll", "slide" or "drag", never "scrub". No model identifiers in commits or code.
- No pull request, merge, deploy, publish or registry listing without asking.

## Review focus

- An impossible date such as `2026-02-30`: rejected, because JavaScript would roll it into March.
- A range or instant touching 1950-01-01 or 2101-01-01: links are clamped and still parse.
- Only one of `latitude_deg` and `longitude_deg`: an error, not a silent geocentric answer.
- A near tie, such as 2026-12-24 against 2023-01-21 (79 km apart): flagged as too close to call.
- A place with no rise or set, such as 80°N in June: an empty list with an explanation.

## Task 1: Orbit URL contract

**Files:** create `website/src/components/sky/orbitUrl.ts`, test `website/src/components/sky/orbitUrl.test.ts`.

**Produces:** `interface OrbitRange { from: Date; to: Date; at?: Date }`, `orbitUrl(range: OrbitRange): string`, `orbitRangeAround(at: Date): OrbitRange`, `parseOrbitSearch(search: string, now: Date): { ok: true; range: OrbitRange } | { ok: false; message: string }`, `MAX_ORBIT_DAYS = 366`.

- [ ] Failing tests: `orbitUrl(orbitRangeAround(2026-12-24T08:32:10Z))` equals the approved example URL exactly; every built URL round-trips; ranges near both supported bounds are clamped; each malformed case returns `ok: false`.
- [ ] Implement, pass, commit.

## Task 2: Orbit geometry

**Files:** create `website/src/components/sky/orbitData.ts`, test beside it.

**Produces:** `eclipticLongitudeDeg(raDeg, decDeg, time)`, `orbitPoint(time)` returning `{ time, distanceKm, longitudeDeg, x, y }` in thousands of km with +y north-up screen coordinates, `orbitSamples(range)`, `timeAtAngle(samples, angleDeg, near)`.

- [ ] Failing tests: Moon minus Sun longitude is 0/90/180/270° at every 2026 phase; drawn radius equals `distanceKm / 1000`; motion is counterclockwise.
- [ ] Implement, pass, commit.

## Task 3: Orbit page

**Files:** create `website/src/components/sky/MoonOrbit.tsx`, `website/src/pages/sky/moon/orbit.astro`; link from `website/src/pages/sky/moon.astro`.

- [ ] Island is `client:only="react"`: scale drawing, distance chart, range input, drag on the Moon and chart, copy link, earlier/later links, error state.
- [ ] Both bodies drawn at the same enlargement, stated on the page.
- [ ] Check in Chromium at 390 px and 1440 px: example link, one-year link, invalid link, no parameters, keyboard and drag.
- [ ] Commit.

## Task 4: Almanac tools

**Files:** create `mcp/package.json`, `mcp/tsconfig.json`, `mcp/scripts/generate-distances.ts`, `mcp/src/tools.ts`, `mcp/src/compare.ts`, tests in `mcp/test/`.

**Produces:** `registerSkyTools(server: McpServer, options?: { now?: () => Date }): void`, `compareDistance(kind, near)`.

- [ ] Failing tests through an in-memory MCP client: the seven tools and their annotations; the December 2026 perigee; its near tie with January 2023; published eclipse, season and phase times as independent checks; each error in the review focus.
- [ ] Distances for every perigee, apogee, full and new Moon are generated at build time, never committed.
- [ ] Implement, pass, commit.

## Task 5: Worker, gateway, CI and docs

**Files:** create `mcp/src/http.ts`, `mcp/src/worker.ts`, `mcp/wrangler.jsonc`, `mcp/README.md`; modify `gateway/src/index.ts`, `gateway/wrangler.jsonc`, root `package.json`, `.github/workflows/test.yml`, `CONTRIBUTING.md`.

- [ ] Failing tests: 16 KiB body limit with and without Content-Length, batch rejected, GET is 405, preflight, a full `tools/call`.
- [ ] Run under `wrangler dev` and call it with the SDK's HTTP client.
- [ ] Full repository checks, then commit and push `feat/almanac-mcp`.

**Deploy order:** `openwaters-sky-mcp` must exist before the gateway deploys with its binding, or the gateway deploy fails.
