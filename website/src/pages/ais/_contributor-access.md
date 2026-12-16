### How do I qualify?

Deliver at least 1,000 messages in a rolling 24 hours that the network had not already heard. Once you qualify, the token credited with those messages gets contributor limits automatically. Each station in your account has its own token, so read with the token of the station that qualified, not with your account’s API token. A qualifying UDP feed also unlocks contributor limits when you read from the same public IPv4 address or IPv6 /64. If you send your own position over UDP with `!AIVDO`, use an authenticated feed to earn the tier. Access lapses when the qualifying count drops below the threshold and returns when you qualify again. See the [API limits](/api/ais/#limits).

### Can I use it commercially in another region?

Yes. Qualifying operators can use the hosted API commercially within contributor limits, including outside the area their receiver hears. For example, a qualifying receiver in Helsinki can power a commercial harbor display in Rotterdam using positions the network hears there. Contributor access includes five streams, up to 200 messages a second per stream, no subscribed-area cap, and the raw NMEA feed. Check the [source terms](/ais/faq/license/) for display and redistribution, and [compare plans](/ais/pricing/) if you need different limits.

### Can I feed other networks at the same time?

Yes. Send your own receiver's receptions to Open Waters and keep your other outputs. The [contributor agreement](https://github.com/openwatersio/aiscast/blob/main/docs/contributor-agreement.md) grants Open Waters no exclusive rights. Overlapping reception helps when another station goes offline, but messages the network already heard do not count toward the threshold.

### What happens when I move the receiver?

For authenticated feeds, keep the same station token when the receiver changes networks. For an unauthenticated UDP feed, credit follows the public network where the receiver is sending. If you attached that network to a token with the [`bind_ip` option](/api/ais/#post-v1-keys), request the token again from the new network. After moving, [check reception](#check) and confirm that enough new traffic is arriving to qualify.

### What station details become public?

The station list can show your station ID, public name, an approximate town or region inferred from traffic, and the coverage footprint of vessels you heard. For a moving receiver, the footprint can reveal its route. If you send your own vessel's position, Open Waters publishes that position and can identify the station by its vessel. Review the own-position switches in your receiver software and see the [privacy policy](/privacy/).
