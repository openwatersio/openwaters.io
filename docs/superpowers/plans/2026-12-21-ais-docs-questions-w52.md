# AIS docs questions 2026-W52 implementation plan

> **For agentic workers:** each workstream below is one agent's whole job. Read "Rules for every workstream" first. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every question in [#380](https://github.com/openwatersio/openwaters.io/issues/380) one canonical public answer, or name the decision or implementation work that blocks one.

**Approach:** Six workstreams run in parallel in one worktree, each owning a disjoint set of files. A workstream researches its questions against named sources, writes only what those sources establish, and reports everything else as an open decision. The coordinator then merges the shared FAQ file, checks each new claim against its cited source, runs the repository checks, and lists open decisions for the maintainer.

**Tech stack:** Astro pages and Markdown fragments under `website/src/pages/`, the shared FAQ in `website/src/pages/ais/_faq.ts`.

**Spec:** issue #380. Its "Done when": each item has one canonical public answer or a dedicated implementation issue, and related pages link to that answer instead of restating it.

## Rules for every workstream

- **A source for every claim.** The [rigor rules](https://github.com/openwatersio/.github/blob/main/docs/agents/rigor.md) apply: research facts, never fill an unknown with a plausible default, and leave policy to the maintainer. A sentence about price, eligibility, limits, licences, retention, coverage or hardware goes in only when one of these says it:
  - a page already in this worktree, including the terms of use (`website/src/pages/_terms.md`, `website/src/pages/terms/commercial-use.astro`), the privacy page and the contributor agreement page;
  - the aiscast repository at `/Users/clarkbw/src/openwaters/aiscast` (docs, code, `LICENSE`), read-only;
  - the issue that tracks the question, when it records a decision under "What we know";
  - the upstream project's own documentation or release notes, for third-party software.
- **No source means no answer.** Record the question as an open decision with what is known, what is undecided, and the issue that tracks it if one exists. An issue's "Undecided" section is not a source.
- **One canonical answer.** Find where the answer lives or belongs, put it there once, and make other pages link to it. Where an existing answer already covers the question, change nothing and report its URL and anchor.
- **Own files only.** Edit only the files listed for the workstream. Changes wanted elsewhere go in the report. `website/src/pages/ais/_faq.ts` belongs to the coordinator: propose entries in the report in that file's object shape.
- **No git writes, no build, no dev server.** The coordinator commits and runs the checks. Format owned files with `npx prettier --write <files>` from `website/`.
- **House style.** "Open Waters AIS" names the service and `aiscast` names the software. Match the surrounding page's voice. Plain sentences, no bold lead-in labels beyond those a fragment already uses, no counts of stations or records, never the word "scrub". Nothing that identifies a correspondent.

## Report format

For every sub-question in the workstream, one line with a status:

- `EXISTING` — already answered; URL and anchor.
- `NEW` — answered in this change; file, anchor, and the source for each claim.
- `OPEN` — needs a maintainer decision; what is known, what is undecided, tracking issue if any.
- `BUILD` — needs implementation, not prose; what is missing, tracking issue if any.

Then: proposed `_faq.ts` entries, links other workstreams' pages should add, and anything found wrong in existing copy.

## Workstreams

### 1. Access and plans

**Files:** `website/src/pages/ais/_commercial-use.md`, `website/src/pages/ais/pricing.astro`, `website/src/pages/ais/_after-checkout.md`, `website/src/pages/api/_ais/limits.md`, `website/src/pages/api/_ais/tokens.md`, `website/src/pages/terms/commercial-use.astro`

**Sources beyond the files:** the terms of use in `website/src/pages/_terms.md` (legal text, read-only for every workstream), `website/src/pages/ais/_plans.ts`, aiscast `docs/limits.md` and `docs/policy.md` ("Funding"), issues #288, #298, #357.

- [ ] Access and plan selection: low-volume commercial use of a personal token; tip- or donation-funded free apps, open source or not; free public maps run by a business; ad-supported maps that cache a worldwide snapshot; one in-venue screen; private multi-user maps; dashboards shared with a customer's clients; multi-tenant fleet platforms; staff-only dashboards; whether free access for a public project requires hosting a receiver; one token across a person's devices or across test and production.
- [ ] What paid plans do and don't change: paying adds no coverage; whether regional add-ons or terms for many small boxes exist.
- [ ] Throughput: whether one worldwide connection carries a large subscription, and any messages-per-second limit on paid plans.
- [ ] Service continuity: how long the service has run, what protects customers if it stops, how price changes reach existing and annual subscribers.

### 2. Application boundary, attribution and source selection

**Files:** `website/src/pages/ais/_data-terms.md`, `website/src/pages/ais/_filtered-feed.md`, `website/src/pages/ais/build.astro`, `website/src/pages/api/_ais/v0-stream.md`, `website/src/pages/api/_ais/v1-stream.md`, `website/src/pages/api/_ais/v1-stream-sse.md`

**Sources beyond the files:** the terms of use page, aiscast `docs/policy.md`, the aiscast stream and tile code for `source` and exclusion parameters, issues #266, #277, #357.

- [ ] Application boundary: per-install tokens or one relay server for paid desktop, mobile and game clients; a pre-ship checklist for mobile apps (per-install tokens, User-Agent, attribution, opt-in onboard contribution, own-ship handling); small on-device history; livestreams that render vessels and keep replays; long-term retention, tracks, geofence alerts and derived products, and where derived output ends and redistribution begins.
- [ ] Attribution and licensing: share-alike for a display kept apart from a site's own database; one combined credit linking to a sources panel; credit on read-only public maps, video, in-game maps and screens.
- [ ] Source selection: provenance on `/v0/stream` and when to move to `/v1/stream`; excluding sources from vector tiles; decoding tiles outside MapLibre.
- [ ] Mixed update rates: why aggregator positions arrive minutes apart while direct receivers report every few seconds, and how to tell which source supplied a position.

### 3. Coverage, archive, identifiers and opt-out

**Files:** `website/src/pages/api/_ais/track-availability.md`, `website/src/pages/api/_ais/eni.md`, `website/src/pages/api/ais.astro`, a new `website/src/pages/api/_ais/identifiers.md` if the identifiers answer needs its own section, `website/src/pages/ais/faq/missing-or-stale-vessel.astro`, the AIS section of `website/src/pages/privacy.astro`, `website/src/pages/ais/alternatives/aisstream.astro`, `website/src/pages/ais/vs/aisstream.astro`

**Sources beyond the files:** the coverage-change announcement in `website/src/content/announcements/`, aiscast `docs/policy.md` and its privacy policy, the aiscast vessel search and lookup code, `https://ais.openwaters.io/v1/stats` and `/openapi.json` (read with a descriptive User-Agent), issues #172, #265, #267, #318, #364.

- [ ] Coverage after aggregate sources leave on 2027-01-01: retained share by region; whether records cached before a cutoff may still be shown; fishing-vessel completeness and offshore range of terrestrial coverage.
- [ ] Coverage self-check: seeing coverage, vessels per hour and source mix for an area before subscribing; gap regions; how coverage grows and how a business can help fill a gap; telling a coverage gap from an account, plan, source or query restriction.
- [ ] Archive: area-wide history versus per-vessel tracks, reach and terms; positions from departed sources; raw source-native files; dated static fields such as draught, by MMSI or across MMSI changes by IMO.
- [ ] Vessel identifiers: which of name, MMSI, IMO, call sign and ENI are searchable and which are only returned.
- [ ] ENI decoding and search: confirm #364's page section covers it.
- [ ] Vessel opt-out: partner-submitted MMSI lists; removal from live data and history.

### 4. Contributor scope, station pages and onboard contribution

**Files:** `website/src/pages/ais/_contributor-access.md`, `website/src/pages/ais/contribute.astro`, `website/src/pages/ais/signalk.astro`

**Sources beyond the files:** the contributor agreement page, aiscast `docs/community.md`, `docs/limits.md` and the contributor-tier and station-page code, the accounts pages for stations, issues #276, #328, #357.

- [ ] Contributor scope: receivers hosted at or operated by a partner counting toward another account; receivers on moving vessels; one app aggregating many opted-in onboard receivers; why a phone's self-reported GPS doesn't count; regional access and discounts when a product needs worldwide access.
- [ ] Station pages: choosing a public display name, linking the operator's website, what the page shows for a receiver aboard a vessel, and keeping the boat's position private.
- [ ] Onboard transponder contribution for commercial vessels: hardware, connection to the transponder, connectivity, data volume, whether own-ship position is included.
- [ ] Supporting the network without commercial use: paying or contributing normalization work; introductions to existing receiver operators or clubs.

### 5. Receiver setup and health

**Files:** `website/src/pages/ais/ais-catcher.astro`, `website/src/pages/ais/getting-started/ashore.astro`, `website/src/pages/ais/getting-started/raspberry-pi.astro`, `website/src/pages/api/_ais/mqtt.md`, `website/src/pages/api/_ais/udp.md`, `website/src/components/ais/`

**Sources beyond the files:** AIS-catcher's README and release notes for version facts, docker-shipfeeder's README, aiscast `docs/community.md` ("Station identity") and the station-identity and `/metrics` or stats code, issues #199, #328, #357, #372. Open PR #228 also edits `ais-catcher.astro`; keep edits away from its Windows certificate section.

- [ ] The AIS-catcher version that `wssmqtt://` and HTTPS outputs need, and the fallback for older builds.
- [ ] Moving from anonymous UDP to authenticated MQTT, and why vessel pages may credit a UDP station.
- [ ] Whether a station ID changes when the sending device or address changes.
- [ ] SDRs the setup wizard doesn't list; VM installs.
- [ ] Site assessment; buying hardware locally versus importing a kit; rooftop antenna height, coax length, grounding and surge protection.
- [ ] Organizational hosting terms (ownership, insurance, maintenance, agreement length, termination), remote management and feed security.
- [ ] Forwarding a station's raw NMEA to other networks and the operator's own servers.
- [ ] Receiver health monitoring: metrics or a message-rate heartbeat that detects a failed SDR.
- [ ] Station discovery for docker-shipfeeder stations (#372): document the account claim path only if the account pages already support it. #353 is a tide-station feature with its own issue; report it as `BUILD`.

### 6. Federation and self-hosting

**Files:** new `website/src/pages/ais/_federation.md` and `website/src/pages/ais/faq/federation.astro`, modelled on `_data-terms.md` and `faq/license.astro`. Create them only if aiscast's docs answer enough to fill a page; otherwise propose FAQ entries that link to the aiscast docs.

**Sources:** aiscast `docs/federation.md`, `docs/policy.md`, `docs/architecture.md`, `LICENSE`, `README.md`, and the federation code.

- [ ] Federation for other AIS networks: peer listing versus feeder, thinning, receiving only volunteer data, removing one station's data when it leaves a node, commercial reuse of receptions passed through a node, licensing for platforms evaluating incremental coverage.
- [ ] Self-hosting: whether third parties may run their own aiscast server and what the AGPL requires of them.

## Coordinator steps

- [ ] Dispatch the six workstreams in parallel on Sonnet.
- [ ] Merge the proposed FAQ entries into `_faq.ts`, dropping duplicates and any entry that restates a canonical page instead of linking to it.
- [ ] Read every changed line against its cited source. Remove any claim the source does not make and move its question to the open-decision list.
- [ ] Add the cross-links the reports ask for.
- [ ] Run `npm run format -w website`, `npm run build` and `npm test -w website`. Fix what fails at its cause.
- [ ] Commit, then give the maintainer the open-decision and implementation lists mapped to #380's checkboxes.

## Review focus

- A policy sentence that reads well and has no source. Each one is a promise to customers.
- A legal conclusion about ODbL, AGPL or a source's terms stated more firmly than the page it links to.
- Two pages answering the same question in different words.
- A version number, hardware figure or date taken from memory instead of upstream documentation.
- An anchor or link that the build accepts and that leads nowhere.
