---
title: AIS coverage is changing—and why the network must stay open
date: 2026-12-17
summary: Two sources we use to bring you real-time AIS data are going away. It makes us more determined to build an open network that no one can close.
projects: [ais]
promoteUntil: 2027-02-01
---

On **January 1, 2027**, we will be losing two sources that currently provide AIS coverage to [Open Waters AIS](/ais/), our open network of live ship positions from volunteer receivers and government feeds:

1. AISHub has changed its terms and will no longer allow redistribution of its AIS positions.
2. aisstream.io is shutting down.

These are only two of our many sources, but you may see fewer vessels in some places, depending on the waters you follow. Our volunteer receivers and open government feeds continue, and as always, we can't promise every vessel or area will be covered.

## AISHub changed the deal

AISHub was built by volunteers who run receivers, send AISHub everything they hear, and get the combined feed back. For years, AISHub's [join page](https://web.archive.org/web/20210507012910/https://www.aishub.net/join-us) promised them: "There are no restrictions on how the users will use the data. Everybody is allowed to publish the data for free or to use it for commercial purposes."

That promise came off the page in 2021, but as recently as August, AISHub told us by email: "We do not set any restrictions on how the data is used, so you are free to use it for your project, including commercial purposes and redistribution." In October, AISHub banned passing the data on to anyone, free or paid. The ban applies to every member from January 1, including the ones who joined under the old promise. Contributors still give AISHub everything their receivers hear, and the [terms](https://www.aishub.net/terms) let AISHub "combine and share" it. AISHub is run by [Astra Paging](https://www.astrapaging.com/data-services), which sells raw AIS streams and historical data to its clients. The volunteers are the only ones who can't share what comes back.

We offered attribution, customer terms carrying the restriction, a paid license, a revenue share, and new receivers that would feed AISHub too. AISHub declined all of them.

Contributors deserve a deal that can't be taken back after they plug in. Ours is below.

## This has happened before

For twenty years, the places people send and find AIS data have been sold, closed, or fenced off. [AISLive](https://panbo.com/changes-at-aislivecom/) put real-time positions behind a subscription in 2005. [MarineTraffic](https://panbo.com/the-new-marinetraffic-internet-ais-service-cautiously-optimistic/), built on volunteer receivers, went commercial in 2014. Positions from Chinese waters [mostly stopped reaching foreign services](https://maritime-executive.com/article/report-new-data-law-cuts-off-access-to-chinese-ais-tracking) after new data laws took effect in 2021. Kpler [bought MarineTraffic and FleetMon](https://www.kpler.com/blog/kpler-acquires-marinetraffic-and-fleetmon-for-maritime-sector-expansion) in 2023 and [folded FleetMon away](https://support.marinetraffic.com/en/articles/9552991-fleetmon-and-marinetraffic-merge-process-for-former-fleetmon-ais-partners-from-january-2024) a year later, then bought Spire's satellite AIS business and [discontinued its APIs](https://servicedocs-sm.kpler.com/). Now [aisstream.io](https://aisstream.io/documentation) is closing and AISHub is shutting the door on redistribution. Aircraft tracking learned the same lesson in 2023, when [ADS-B Exchange was sold](https://hackaday.com/2023/01/26/ads-b-exchange-sells-up-contributors-unhappy/) and its volunteers left to build open alternatives.

Most of these were ordinary business decisions. Each time, the people who hosted the receivers and built on the data had no say.

## Built to stay open

We want Open Waters to be different.

Our [contributor agreement](https://github.com/openwatersio/aiscast/blob/main/docs/contributor-agreement.md) keeps volunteer data open. Each reception is public domain under CC0. We plan to release the combined volunteer database under the Open Database License, so anyone will be able to use it, mirror it, or run a successor network. We will never relicense it, forbid its redistribution, or grant anyone an exclusive license to it, even if Open Water Software is sold.

The [server behind Open Waters AIS](https://github.com/openwatersio/aiscast) is open source, and other servers can already [join the network as nodes](https://github.com/openwatersio/aiscast/blob/main/docs/federation.md). We want that to grow into a federation, so the network doesn't depend on any one operator, including us.

Paid plans fund the hosted service. They don't buy us the right to close what contributors gave to everyone.

## Help fill the gaps

Since AISHub announced its new terms in October, the number of volunteer receivers feeding Open Waters has more than tripled, from 32 to more than 110. AISHub still covers waters we don't yet, so every new receiver counts.

The answer to a closed feed is more receivers. If you live near water, [connect a receiver you already run](/ais/contribute/), or [set up a shore station](/ais/getting-started/ashore/) with a Raspberry Pi and an inexpensive radio. Contributors get commercial access at no charge within contributor limits, and every vessel your antenna hears stays open for everyone.

[Become a contributor](/ais/contribute/) · [See current coverage](/ais/network) · [About Open Waters AIS](/ais/)
