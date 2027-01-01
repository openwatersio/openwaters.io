---
title: New limits on older vessel tracks
date: 2027-01-01
summary: Vessel tracks older than 7 days now need a free account, and free access covers older tracks for 100 different vessels every 30 days.
projects: [ais]
---

A small number of clients have been copying track history from Open Waters AIS in bulk, one vessel after another. That takes server time away from everyone else, so free access now has limits on older tracks:

- **More than 7 days back:** you need a free account. [Sign in](/account/ais/tokens) and create an API token. Tracks from the last 7 days still need no account.
- **More than 48 hours back:** you can open tracks for 100 different vessels in any 30 days. Once you've opened a vessel, looking at it again during that time doesn't count. You can make 12 requests a minute, one at a time.

Nothing changes for live positions, tracks from the last 48 hours, contributors, or paid plans. In the last month, fewer than 2 in 100 of the free users who looked at older tracks went past 100 vessels.

On the map, a range that needs an account asks you to sign in. In the API, it gets a `403` that says how. Past 100 vessels, you get a `429` with a `Retry-After` header that says when there will be room again. The [limits page](/api/ais/#limits) has the details.

If you need history for many vessels, [host a receiver](/ais/contribute/) for contributor access, see the [paid plans](/ais/pricing/), or [write to us](mailto:hello@openwaters.io) about a larger export.
