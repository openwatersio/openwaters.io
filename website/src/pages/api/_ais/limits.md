To keep the service sustainable, we have limits on how much data you can request. They depend on your [token](#authentication) and whether you read from a network with a qualifying UDP feed. Without either, you are on the anonymous tier.

**Contributor** limits unlock when at least 1,000 messages the network had not already heard are credited to a token’s stations or to a UDP network in a rolling 24 hours. For UDP, feed and read using the same public IPv4 address or IPv6 /64. Stations sending their own position as `!AIVDO` over UDP must switch to an authenticated feed to earn the tier. The tier lapses below that threshold and returns when you qualify again. Operators whose own receiver contribution qualifies can use the service commercially at no cost within the tier limits. Follow each [data source’s license and attribution requirements](/ais/faq/license/).

Anonymous and Personal access are free for non-commercial use. [Get a free personal token](/ais/token/) for higher limits. For commercial use or higher limits, [compare AIS plans](/ais/pricing/). You can start a Fleet, Region, or World trial online or contact us about a Custom plan.

|                                        | Anonymous     | Personal | Contributor | Partner / admin |
| -------------------------------------- | ------------- | -------- | ----------- | --------------- |
| Concurrent streams                     | 2 per address | 2        | 5           | as issued       |
| Messages/s per stream (excess thinned) | 20            | 50       | 200         | as issued       |
| Subscribed area (sq °)                 | 100           | 400      | unlimited   | as issued       |
| Vessels followed by MMSI per stream    | 10            | 50       | 200         | as issued       |
| Raw NMEA feed                          | no            | no       | yes         | yes             |
| Publish                                | no            | yes      | yes         | admin only      |

Paid plans use partner tokens. Fleet follows specific vessels by MMSI or IMO. Region and World also support area subscriptions. See the [pricing page](/ais/pricing/#plans) for each plan’s stream, area, and vessel-list limits. The `welcome` frame reports the limits on your token.

- 32 concurrent streams per network address across all tokens, and 20 WebSocket connects per minute per address.
- 120 requests per minute per address on the HTTP endpoints, and 10 per minute on `POST /v1/keys` and in-band `register`.
- 600 requests per minute per address on `/v1/vessels/tiles/{z}/{x}/{y}`, apart from the 120. A map view is about 20 tiles. `/v1/vessels/tiles.json` counts toward the 120. The subscribed area limit does not apply to tiles.
- 500 UDP sentences a second per source address.
- A client that falls 1,024 events behind is disconnected.
- Publishing: 6,000 sentences a minute per token on MQTT and the WebSocket (1,000 per WebSocket frame, 1 MB per MQTT packet), 600 posts a minute and 1 MB per post on `/v1/receive`.
