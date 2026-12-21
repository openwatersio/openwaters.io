## How is a node different from a feeder?

A feeder is a receiver that sends what it hears to Open Waters AIS. A node is a server. It gets a token from another server, called a peer, publishes what its own volunteer receivers hear, and subscribes to everything the peer serves. The peer needs nothing node-specific: it serves a node like any client that publishes and subscribes on one token.

How the peer shows the receivers behind a node depends on whether the peer's operator has listed the node. For a listed node, each receiver is filed as a station of its own. For a node that is not listed, its UDP senders appear as one station and its other receivers as paths inside one receiver.

Data travels one hop. A node never publishes what it got from a peer, so nothing loops, and every node connected to a peer still sees the other nodes' receivers because the peer serves them to all its clients.

Today the network is one hub, Open Waters, and its address is compiled into aiscast. To be listed by Open Waters, write to [hello@openwaters.io](mailto:hello@openwaters.io) with the node's account, which the server logs at start. The [federation protocol](https://github.com/openwatersio/aiscast/blob/main/docs/federation.md) covers keys, tokens, subscribing and publishing for anyone writing a node of their own.

## Is a node's traffic thinned?

It depends on the node's token.

- A personal token cannot subscribe to everything. The peer refuses the subscription and keeps the connection open.
- A node whose stations earn the feeder tier gets a stream with no area limit, thinned at 200 messages a second. Thinning means fewer messages, with the connection staying up. See the [access tiers](https://github.com/openwatersio/aiscast/blob/main/docs/limits.md).
- A node the peer's operator has listed gets no rate, area or vessel limits, and no publish limit.

## Can a node receive only volunteer data?

Not yet. A node narrows its subscription by area, MMSI or IMO, and the protocol has no way to ask for only some sources. A subscription that names the sources it wants is on the list of future improvements.

Each event carries its `source`, so a node can tell volunteer receptions from feed receptions after it receives them. Volunteer receptions come from `station:`, `udp:`, `mmsi:` or `peer:` sources.

## What happens to a station's data when it leaves a node?

A station can stop sharing at any time, with no notice. Open Waters then releases no new data from it. Data already released stays released, under the [contributor agreement](/ais/contributor-agreement/).

A peer can revoke a node's token, which stops the node as a whole. It cannot stop one of the node's stations that way. Revoking a token does not delete what the peer already stored. A way for a peer to tell its nodes about revoked stations and purged data, so they can drop what they already received, is on the list of future improvements.

## Can receptions passed through a node be reused commercially?

Each event carries a `license` and an `attribution` field, and a display must show the credit line.

- A volunteer's reception that a node receives from Open Waters is licensed [CC0](https://creativecommons.org/publicdomain/zero/1.0/) under the contributor agreement. The agreement says anyone may use the receptions for any purpose, including commercial use. The aggregate database is under the ODbL, which [the data terms](/ais/faq/license/) explain.
- A feed's reception keeps the license and credit of that feed. A node re-serves it on the feed's own terms. An event whose source has no license known to the node is dropped.
- Nothing checks the CC0 terms on the data a node publishes. They rest on the node serving the same contributor agreement.

Commercial use of the hosted service is separate from the license on the data. [Paid plans and qualifying receiver contributions](/ais/pricing/) cover it.

## Is there an evaluation license for a platform that wants to test incremental coverage?

The published terms do not include an evaluation license. Personal access is for non-commercial use, and commercial access is through a paid plan or a qualifying receiver contribution. Fleet, Region, and World start with a trial at the plan's full limits, and a Custom plan has negotiated limits; [the pricing page](/ais/pricing/) has both. For anything else, including what you want to evaluate, write to [hello@openwaters.io](mailto:hello@openwaters.io).

## May I run my own aiscast server?

The aiscast server and viewer are licensed under [AGPL-3.0](https://github.com/openwatersio/aiscast/blob/main/LICENSE). The Signal K plugin is [MIT](https://github.com/openwatersio/aiscast/blob/main/signalk-plugin/LICENSE).

The license says you may run covered works that you do not convey without conditions, as long as your license stays in force. Section 13 adds that if you modify the program, your modified version must offer every user who interacts with it remotely over a network the chance to receive the Corresponding Source of your version. This page does not interpret the license beyond its text. Read [the license](https://github.com/openwatersio/aiscast/blob/main/LICENSE) for your case.

The software license does not cover the data. Data keeps the terms of its source, and the [data terms](/ais/faq/license/) list them.

A few things to know before you run one:

- A stock build connects to the Open Waters hub when it starts, publishes what its own volunteer receivers hear, and subscribes to what the hub serves. A build made with `-tags nonetwork` stays off the network.
- Kystverket allows one TCP connection per source IP. If another server on your network already pulls it, leave it out of yours.
- The [README](https://github.com/openwatersio/aiscast/blob/main/README.md#run-a-node) describes running a node, and the [server README](https://github.com/openwatersio/aiscast/blob/main/server/README.md#network) covers its settings.
