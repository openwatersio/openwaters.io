To keep the service sustainable, we have limits on how much data you can request. They depend on your [token](#authentication) and whether you read from a network with a qualifying UDP feed. Without either, you are on the anonymous tier.

**Contributor** limits unlock when at least 1,000 messages the network had not already heard are credited to a token’s stations or to a UDP network during the current UTC hour and previous 23 hours. The stations in an [Open Waters account](/account/ais/stations) count together, and the tokens in the account share one set of contributor limits. For UDP, feed and read using the same public IPv4 address or IPv6 /64. Stations sending their own position as `!AIVDO` on the shared UDP port must switch to an authenticated feed to earn the tier. The tier lapses below that threshold and returns when you qualify again. Operators with a [qualifying contribution](/ais/contribute/#access), including receivers operated by others with their consent, can use the service commercially at no cost within the tier limits. Follow each [data source’s license and attribution requirements](/ais/faq/license/).

Anonymous and Personal access are free for non-commercial use. When load is high, we may tighten free limits, starting with anonymous access. [Get a free personal token](/account/ais/tokens) for higher limits. For commercial use or higher limits, [compare AIS plans](/ais/pricing/). You can start a Fleet, Region, or World trial online or contact us about a Custom plan.

|                                                               | Anonymous     | Personal             | Contributor | Partner / admin |
| ------------------------------------------------------------- | ------------- | -------------------- | ----------- | --------------- |
| Concurrent streams                                            | 2 per address | 2                    | 5           | as issued       |
| Messages/s per stream (excess thinned)                        | 20            | 50                   | 200         | as issued       |
| Subscribed area (sq °)                                        | 100           | 400                  | unlimited   | as issued       |
| Vessels followed by MMSI per stream                           | 10            | 50                   | 200         | as issued       |
| Vessel lookup by IMO number                                   | no            | no                   | yes         | yes             |
| Vessel lookup by ENI                                          | yes           | yes                  | yes         | yes             |
| Area and list queries per minute                              | 20            | 60                   | shared 120  | as issued       |
| Track history                                                 | 7 days        | all, with an account | all         | all             |
| Vessels opened for [older tracks](#older-tracks), per 30 days | 100           | 100                  | unlimited   | unlimited       |
| Raw NMEA feed                                                 | no            | no                   | yes         | yes             |
| Publish                                                       | no            | yes                  | yes         | admin only      |

The vessel cap also bounds a list on [`/v1/vessels`](#get-v1-vessels) and the MCP `get_vessels` tool, where each MMSI, IMO number, or [ENI](#inland-vessels-by-eni) counts once. Every tier sees the IMO number and ENI in the vessels it gets back.

Paid plans add a shared allowance to account tokens. Fleet follows specific vessels by MMSI or IMO. Region and World also support area subscriptions. See the [pricing page](/ais/pricing/#plans) for each plan’s stream, area, and vessel-list limits. Subscriptions using the plan allowance have no messages-per-second limit. Other allowances retain their own rates. The disconnect for a client that falls behind, listed below, still applies. Check the WebSocket [welcome frame](#stream-v1) for `allowances` as well as `limits`.

- 32 concurrent streams per network address across all tokens.
- 20 stream connects per minute per token, and 10 per minute per address without a token. [`/v0/stream`](#stream-v0) counts 20 per address, because its token arrives after the connection opens. A working client connects once and waits between reconnects.
- 120 requests per minute per address on the HTTP endpoints and `/mcp`. This is the shared limit.
- 20 area and list queries per minute per address on `/v1/vessels` without a token, and 60 with a personal token, apart from the shared 120. A personal token's 60 also counts per token, so a token used from several addresses has 60 a minute in all. These are requests that name a `bbox`, an `around`, or a list of vessels. For continuous updates, subscribe to the [stream](#stream-v1) instead of polling. A search with `q` counts toward the shared limit. From the contributor tier up, area and list queries count toward the shared limit too.
- 12 track requests per minute per address without a token, apart from the shared 120. With a token, tracks count toward the shared limit. [Older tracks](#older-tracks) have limits of their own.
- An [MCP](#mcp) tool call that answers an area, a list of vessels, or a track counts against the same area or track budget as the HTTP endpoint, as well as the shared limit.
- 10 requests per minute per address on `POST /v1/keys` and in-band `register`, and tokens for at most 5 new keys an hour per address. A key that has held a token before does not count, so renewing a token is never refused for this. One token is all a client needs.
- 600 requests per minute per address on `/v1/vessels/tiles/{z}/{x}/{y}`, apart from the shared 120. A map view is about 20 tiles. `/v1/vessels/tiles.json` counts toward the shared 120. The subscribed area limit does not apply to tiles.
- 500 UDP sentences a second per source address.
- Per-address limits on requests, connections, and tokens count an IPv6 /64 as one address.
- A request past a per-minute or per-hour limit gets a `429` with a `Retry-After` header in seconds. The body names the limit and says what to do instead. A client that keeps sending past its refusals earns a [penalty](#penalties). A stream refused for the concurrent stream cap gets a `429` without `Retry-After`: close another stream before connecting again.
- A client that falls 1,024 events behind is disconnected.
- Publishing: 6,000 sentences a minute per token on MQTT and the WebSocket (1,000 per WebSocket frame, 1 MB per MQTT packet), 600 posts a minute and 1 MB per post on `/v1/receive`.

### Older tracks

These limits apply to Anonymous and Personal access, over HTTP and [MCP](#mcp) together. Contributor, partner, and paid access don't have them. An MCP call that is refused gets a tool error that says why, in place of the HTTP status and headers below.

A track that starts **more than 7 days ago** needs a token from a free [Open Waters account](/account/ais/tokens). Without one, the request gets a `403` that says how to get it. Asking for exactly 7 days works, since the server allows an hour of slack. A new account usually works within a minute. A personal token made with [`POST /v1/keys`](#post-v1-keys) and not linked to an account reaches 7 days.

A track that starts **more than 48 hours ago** has these limits:

- 100 different vessels in any 30 days. A vessel counts from the first answer that holds a position older than 48 hours, and stays open for 30 days, so asking for it again is free. The count is for your whole account. Without an account, it is per address, shared by everyone behind that address, and per token if you send one. The next vessel gets a `429` whose body starts with `history limit:`, and its `Retry-After` can be days.
- 12 requests per minute per address, and per token. One request covers up to 366 days, so ask for a long range once, not in pieces.
- One request at a time per address, and per token. A second one waits up to 5 seconds for the first, then gets a `429`.
- A small number of reads at once, shared by everyone on free access. When the server is busy, a request waits up to 5 seconds, then gets a `503` with a `Retry-After` header.

Of these limits, only the 12 a minute can lead to a [penalty](#penalties). A refused request doesn't open a vessel.

### Penalties

A client that keeps sending after its `429`s is held for a while. During a penalty, every request it makes to an endpoint with a limit is refused with a `429` and a `Retry-After` header before it is counted or answered. The body starts with `held:` and says how long is left. On MQTT the refusal is CONNACK code 3, and on [`/v0/stream`](#stream-v0) it is an `error` frame once the subscription names the token.

- A client earns a strike in a minute where one limit refuses it as many times as that limit allows, and at least 10 times. For the 20 area queries a minute without a token, that is 40 requests in the minute with the last 20 refused. A tight reconnect loop earns one the same way from the connect limit.
- A client that waits for `Retry-After`, and never has more than its limit in flight at once, gets one strike at most.
- Each strike sets a longer penalty: 1 minute, 5 minutes, 30 minutes, 6 hours, then 24 hours for every strike after that. A client earns at most one strike a minute, and requests refused during a penalty do not add more. Each full day without a new strike forgives one.
- Without a token, the strike goes to your address. With a personal token, it goes to the token, and also to the address when the limit counts by address.
- An address under penalty cannot get a token for a new key. A personal token issued before the penalty began keeps working at that address unless it has strikes of its own, and can be renewed. One client on a shared network therefore does not lock out neighbors who already hold tokens.
- Contributor and partner tokens earn strikes only from limits that count by the token, such as stream connects, and a penalty on their address does not hold them. A token issued with its own request limit is never held.
- When 8 IPv6 /64s inside one /48 are under penalty at once, the penalty covers the whole /48.
- A penalty does not close streams that are already open, and never stops data you send over an open connection, `/v1/receive`, or UDP. It does hold new stream and MQTT connections.

If you are held and think it is a mistake, email [hello@openwaters.io](mailto:hello@openwaters.io) with the time and the response body.
