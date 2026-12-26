### How do I qualify?

Deliver at least 1,000 messages the network had not already heard. The network counts the current UTC hour and the previous 23 hours. Messages from the oldest hour drop out together at the next hour boundary. The stations in your account count together. Once you qualify, every token in the account gets contributor limits automatically, including your API token. The tokens share one set of contributor limits. Without an account, the limits go to the token that sent the messages. A qualifying UDP feed also unlocks contributor limits when you read from the same public IPv4 address or IPv6 /64. If you send your own position on the shared UDP port with `!AIVDO`, use an authenticated feed to earn the tier. Access lapses when the qualifying count drops below the threshold and returns when you qualify again. See the [API limits](/api/ais/#limits).

### Can I use it commercially in another region?

Yes. Qualifying operators can use the hosted API commercially within contributor limits, including outside the area their receiver hears. For example, a qualifying receiver in Helsinki can power a commercial harbor display in Rotterdam using positions the network hears there. Contributor access includes five streams, up to 200 messages a second per stream, no subscribed-area cap, and the raw NMEA feed. Check the [source terms](/ais/faq/license/) for display and redistribution, and [compare plans](/ais/pricing/) if you need different limits.

### Does a receiver on a boat count?

Yes. The tier counts new messages credited to your station during the current UTC hour and the previous 23 hours. It does not check where the receiver is or whether it moves. Keep the same station token as the boat travels, and see [what happens when you move the receiver](#what-happens-when-i-move-the-receiver).

### Does a position from my phone's GPS count?

The tier is for receptions. The [contributor agreement](/ais/contributor-agreement/) asks you to send only data your station received over the air, and a GPS fix is not a reception. The server can count authenticated GPS-based reports toward the threshold, but that does not make them eligible under the agreement. In Signal K, turn off “Fallback to self-reported AIS position”, which is on by default. A station on the shared UDP port that sends its own vessel's position with `!AIVDO` does not earn the tier on that address either, because the position is self-reported.

### Can a receiver run by someone else count toward my account?

Yes, with the operator's consent. Credit goes to the account that holds the station's token, and the stations in one account count together. That covers a receiver a partner hosts or operates for you, and an app that collects stations from many users. You must have each receiver operator's consent to license what it hears under the [contributor agreement](/ais/contributor-agreement/). We may ask for proof of that consent at any time.

### Can I feed other networks at the same time?

Yes. Send your own receiver's receptions to Open Waters and keep your other outputs. The [contributor agreement](/ais/contributor-agreement/) grants Open Waters no exclusive rights. Overlapping reception helps when another station goes offline, but messages the network already heard do not count toward the threshold.

### What happens when I move the receiver?

For authenticated feeds, keep the same station token when the receiver changes networks. For an unauthenticated UDP feed, credit follows the public network where the receiver is sending. If you linked the UDP station to your account, [link it again](#udp-credit) from the new network. After moving, [check reception](#check) and confirm that enough new traffic is arriving to qualify.

### What station details become public?

The station list can show your station ID, public name, an approximate town or region inferred from traffic, and the coverage footprint of vessels you heard. For a moving receiver, the footprint can reveal its route. If you send your own vessel's position, Open Waters publishes that position and can identify the station by its vessel. Review the own-position switches in your receiver software and see the [privacy policy](/privacy/).

The public list covers stations heard in the last 30 days. Open a listed station’s page to see its activity. It shows when the station was last heard, the vessels it heard in the last 24 hours by class and how many of them no other station heard, its messages per hour over seven days with its uptime, the vessels it reported most recently, and the area it hears on the map. When the network identifies the station’s own vessel, the page links to it. Reports on a dedicated UDP port cannot establish that link or name the station.

### How do I name my station?

Add a name when you add the station to your account, or rename it from the station's page in your account. The name is optional and public, up to 40 characters of letters, digits, spaces and basic punctuation. A staff name takes precedence, and a locked station can have its name hidden. Without a staff or operator name, the station can show the vessel name from a transponder or a Signal K self-report, or an approximate location. A station page has no field for a website link.
