---
title: New terms, one privacy policy, and how we pay for all this
date: 2026-12-18
summary: Open Waters has one set of terms and one privacy policy for everything we host. The services stay free for personal use, and commercial use pays for them.
promoteUntil: 2027-02-01
---

Nobody enjoys reading terms of use, so this post covers what the new [terms](/terms/) and [privacy policy](/privacy/) say, what changes for you, and why we wrote them. Both take effect today.

Free for personal use and paid for commercial use is how [AIS](/ais/) has worked since it launched. It now applies to all of our services. Nothing changes today.

## Why

Most of the software we build is free & open source. We like it that way.

Open source code is free to copy. Running it for everyone is not. We host global map tiles for [Seascape](/charts/seascape/) and [Seamap](/charts/seamap/), the [Tides](/api/tides/) & [Currents](/api/currents/) APIs, [Stillwell](https://stillwell.openwaters.io), and the [AIS](/ais/) network, and most of the people using them have never paid us anything. Last month the hosting bill for those services was $750, double the month before. That's a good problem, because it means people are using what we build. But it's still a bill that grows every month. We'd like to keep paying it, and we'd like to build more tools and services too.

When we launched [AIS](/ais/) in August, we tried a model: free for personal use, paid for commercial use. It's working. AIS answered 50 million requests in the last week, and about 950 live streams are open as I write this. Nearly all of that is free use, on people's own boats and in their hobby projects. A handful of companies pay for it. People building a new product use it for free while they build, and buy a plan once the product earns revenue. The companies get a service they can build a product on, and their fees cover the people using it for free.

We want that deal for everything we run. An individual mariner checking the tide shouldn't need a credit card. Neither should someone still looking for their first customer. A company earning money from a product built on our tide predictions should chip in.

## What changes today

**One set of terms for everything on openwaters.io.** Our services are free for non-commercial use within their published limits. Commercial use needs a paid plan, contributor access, or our permission. Show the data's credit where you show the data, and don't use any of it for navigation. The terms cover the services we host. They don't touch the open licenses on our code or data, and if you run our software yourself, they don't apply to your copy.

**One privacy policy for everything we run.** We log requests to keep the services running and stop abuse, and we delete those logs within 90 days. We don't sell personal data, show ads, or track you across other sites. If you contribute data, it's published under an open license, and the policy says what that means for you.

**User accounts.** You can now create an [account](/account/) to manage your AIS access. Over time it will be where you manage access to all of our services.

If you're wondering which side of the line you're on, the [commercial use page](/terms/commercial-use/) has examples. A chart plotter on your own boat, a hobby project, a thesis: free. An app you sell, a site with ads, a tool your company runs for its own work: commercial.

A product you're still building is free until it earns revenue, whether you're one person or a company. Revenue includes sales, subscriptions, advertising, and payments from clients. Once the product earns any of that, it needs a plan. Donations to a community project don't count as revenue. This doesn't cover a tool a business runs for its own work, or something you're paid to build for a client. If you're still not sure, [ask us](/contact/).

## What this means for each service

**AIS: the same model.** The free stream, personal tokens, [contributor access](/ais/contribute/), and [paid plans](/ais/pricing/) stay. Two things are new: you manage your access from your [account](/account/), and a product you're still building is free until it earns revenue.

**Everything else: no new limits today, changes in 2027.** Seascape and Seamap tiles, the Tides & Currents APIs, and Stillwell still work without an account. We have added no new limits and no enforcement.

Two things are coming:

- **February 1, 2027:** requests from software to `api.openwaters.io`, `ais.openwaters.io`, and `tiles.openwaters.io` need a `User-Agent` header that names your app and gives us a way to reach you. Stillwell already requires it. The [User-Agent policy](/terms/user-agent/) has the details and code samples. We ask for this so we can email you before a change breaks your app, instead of after.
- **Later in 2027:** we'll add sensible limits for anonymous use, API tokens for people who need more, and modest fees for commercial use.

The terms ask commercial users for a plan or our permission, and these services have no plans yet. If you use any of them commercially today, or you plan to, [get in touch](/contact/).

## Yes, this is how it usually starts

A post about new terms from a project you rely on is usually bad news. A free service gets popular, the bill grows, and the terms change to close what was open. There's a word for that, enshittification, and we're tired of it too. [It is happening to AIS data right now](/updates/ais-coverage-is-changing/).

Charging the businesses that build on our services is the most honest model we know of. It keeps the [code open and the data open](https://openwaters.io/license/), and it keeps the services free for the people we started building them for. If we got something wrong in the terms, or they don't fit what you're doing, [tell us](/contact/). A person reads it.

— Brandon
