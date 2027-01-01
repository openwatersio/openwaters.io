Open Water Software, LLC ("we", "us") runs Open Waters. This policy covers everything we host at openwaters.io and its subdomains.

Last updated January 1, 2027.

## Summary

- You can read the website and use some of our services without an account.
- We log requests to run the services and stop abuse. We delete request logs within 90 days.
- We do not sell personal data, show ads, or track you across other sites.
- Data you contribute is published under an open license. We cannot take back copies that others hold.
- If something we publish is linked to you personally, you can [ask us to remove it](#your-rights).

## What we collect

**When you use a service.** Our servers log each request or a sample of them. A log entry can hold your IP address, a location estimated from it, what you asked for, the time, the result, the site that sent you, and the name of your browser or app, with any contact details it sends. We use those contact details to reach an app's author about a change or about traffic that causes trouble. We do not use them for marketing. What you asked for can include a place, such as the position you want a prediction for or the area on your map. It can also include a vessel you looked up. If you subscribe to a live vessel stream, the log we keep for 90 days holds the areas you asked for, how many vessels you named, and roughly where those vessels were, but not which vessels they were. Entries from before 2027 may still name them until we delete them. If you named them in the web address, the log we delete within two weeks keeps that address. The logs we write ourselves leave out the body of any other request. If you use an API credential, they record its ID and not the credential, so we can connect those requests to your account or station. We also count requests, and we keep a record of clients that repeatedly break our limits. If you open older vessel tracks on free access, we keep a list of those vessels to apply the limit on them.

**When you have an account.** We keep your email address, what you store in or link to the account, and a record that you accepted the [terms of use](/terms/). If you sign in through another service, we also keep the name and picture it gives us. We encrypt any private key or token saved in your account.

**When you pay.** A payment processor takes your payment on its own pages. We see your name, email address, and plan. We do not see your card number.

**When you ask for email updates.** If you say yes to product news in your account, we keep your answer and pass your email address to [Resend](https://resend.com/legal/privacy-policy), which sends the emails for us. If you contribute data, we may also pass details of your contribution, such as your station's name and message counts, so the email can include them. Every update has a link to unsubscribe.

**When you contribute data.** We keep what you send, when it arrived, and which contributor it came from. The service may show a public name, an approximate area, and how and when you send. If your equipment sends without an API credential, we may name it by a code made from its IP address. The code is public, and we hold the key to it. Contributed data can show where your equipment is, or where your boat is and has been. The service's pages and its contributor agreement explain what is shared and what you can turn off.

**When you write to us.** We keep the message and notes about it, and use them to answer you and follow up. We use software to sort mail and draft replies, including AI tools. A person reads your message and sends the reply.

## Vessel data

<span id="ais-privacy"></span>

Vessels broadcast their identity, position, and voyage over open radio so that others can see them. We collect these broadcasts from governments, other networks, and volunteers. We add details from public registers and other public sources, which can include the name of an owner or a person known for the vessel. We publish all of this, including past tracks, and search engines can list it.

Most of this is commercial traffic. A small craft is different, because its track can show where a person is or lives. We publish it because vessels broadcast it to everyone in range, and because it supports safety, research, and search and rescue. The opt-out is the safeguard for people.

### Vessel opt-out

If a small craft is linked to you, email [hello@openwaters.io](mailto:hello@openwaters.io) with its MMSI and something that shows your connection. A photo, a mooring or insurance document, or a club listing is enough. You do not have to be the registered owner. It is free, and a person handles it. Vessels that must carry AIS by law are not covered.

Within 30 days we stop publishing the vessel, delete it from the database that serves our maps and APIs, and confirm it in writing. Backups expire within 70 days after that. We keep the MMSI on a list so that we do not publish it again, and we delete your proof.

Some things stay:

- our raw archive, which holds all vessels together. We leave the vessel out when we rebuild from it.
- totals that count vessels without naming them
- what your own station heard from other vessels, and its listing, which can carry your vessel's name
- copies that other people, networks, and search engines hold

Anyone with a receiver can still hear your transponder.

If we feature you by name alongside a vessel, we will remove that when you ask, whatever the vessel.

## How we use it

We use personal data to:

- provide the services, your account, and your plan
- enforce limits, stop abuse, and find and fix faults
- learn how the services are used and plan what to build
- tell you about your account, your plan, your contributed data, or a change to our terms or policies

We send product news only if you ask for it.

If the GDPR applies to you, our legal basis is our contract with you for accounts and plans, your consent for product news, and the law where it requires us to keep or disclose something. For the rest, it is our legitimate interest in running, securing, and improving the services and in publishing open marine data.

## How long we keep it

- **Request logs:** logs that hold your full IP address are deleted within two weeks. One log is kept for 90 days. It holds a shortened address and a code made from the full address. We hold the key to that code, so we could work out the address.
- **Error messages and limit records:** these can also hold an IP address. We keep them only as long as we need them to fix the fault or enforce the limit.
- **Older vessel tracks you open on free access:** 30 days, plus up to an hour until the next cleanup. We keep the vessel's number, the time, and a code made from your account. If you have no account, the code is made from your IP address, and a second one from your token if you use one. We hold the key to these codes.
- **Accounts:** until you close your account. To close it, email us.
- **Payment records:** as long as tax and accounting law requires.
- **Vessel data and contributed data:** indefinitely, except as the vessel opt-out says.
- **Email:** as long as we need it to deal with your request or our work with you.

## Cookies, storage, and analytics

We use cookies only to keep you signed in and to remember your settings. Some pages also keep settings, searches, or API credentials in your browser's storage, such as `localStorage`. Clearing the site's data in your browser removes them.

We count visits with [Plausible](https://plausible.io/data-policy), which sets no cookies and does not keep your IP address. It records the page address, the site that sent you, your approximate location, your type of browser and device, and some actions, such as following a download link. A page address can name the vessel or place you are looking at.

## Your location

A map can open near you. It uses an estimate of your location based on your IP address. We get your precise location only if you allow it in your browser. Some features keep it in your browser, and others send it to our APIs to answer your request. If you share the address of a map page, it can show the area you were viewing.

## Who else handles it

These companies process data for us:

- **Cloudflare** hosts most of the services and their storage, and delivers account emails. It also keeps its own security logs.
- **Hetzner** hosts servers in Finland.
- **Google** runs our email, and **Anthropic** provides the AI tools we use with it.
- **Stripe** takes payments.
- **Resend** sends our email updates and holds the list of people who asked for them.
- **Plausible** counts visits, and **Grafana** stores counts and timings that name no visitor.

We also share data in these cases:

- **Partners.** We pass contributed data to other networks and public archives, such as NOAA for depth soundings. Each has its own rules.
- **Maps and media.** Some pages load maps, photos, or data straight from another provider. That provider sees your IP address and what your browser asked for.
- **The law.** We may disclose data when the law requires it.
- **A sale.** If we sell or transfer the services, this data can go with them, under this policy.

We are a company in the United States, and our providers work in several countries. Your data may be processed outside the country where you live.

## Your rights

You can ask what we hold about you, and ask us to correct it, delete it, or give you a copy. You can also object to how we use it. If something we publish is linked to you personally, you can ask us to remove it. For a small craft, the [vessel opt-out](#vessel-opt-out) says how that works.

Email [hello@openwaters.io](mailto:hello@openwaters.io). If you have no account, we may need something to find your data, such as your station ID, or your IP address and when you used the service. Never send us a working token or private key. We cannot recall data that has already been published under an open license.

You can also complain to your data protection authority.

The services are not directed to children under 13, and we do not knowingly collect personal data from them.

## Changes

The history of this page is public in the [website's repository](https://github.com/openwatersio/openwaters.io). If a change matters to your rights, we post it at least 30 days before it takes effect and email everyone who has an account or a paid plan. Wording fixes and changes the law requires can take effect when we post them.

## Contact

Open Water Software, LLC  
411 Walnut St #15547  
Green Cove Springs, FL 32043  
[hello@openwaters.io](mailto:hello@openwaters.io)

A person reads it.
