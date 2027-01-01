Connect to `wss://ais.openwaters.io/v1/stream`, send a `subscribe` frame, and every AIS message from the area or vessels you asked for arrives as a JSON text frame. Add `?key=<token>` or `Authorization: Bearer` for higher limits. Use a personal token to publish receiver data.

### Messages you send

#### `subscribe`

Subscribe to bounding boxes, a list of MMSIs, or both. A message matches if it is inside any box or from any listed vessel, and MMSI matches include positionless messages such as static data. Contributor and partner tokens can also subscribe by IMO number using `imo`. Each IMO counts toward the same list limit as an MMSI. The stream does not follow vessels by ENI and answers a subscription that names `eni` with an `error`; [look the ENI up](#inland-vessels-by-eni) on `/v1/vessels` and subscribe by MMSI. No events arrive until the first subscribe, and sending another replaces the subscription.

```json
{"type": "subscribe", "bbox": [[41.2, -71.2, 42.0, -70.0], [58.5, 9.5, 60.5, 11.5]]}
{"type": "subscribe", "mmsi": [368168720, 257090090]}
{"type": "subscribe", "bbox": [[41.2, -71.2, 42.0, -70.0]], "mmsi": [368168720], "snapshot": true}
```

Filters combine with OR (`bbox`, `mmsi`, and `imo`; `eni` is not supported on the stream), so a combined subscription like the third example watches an area while following pinned vessels anywhere, and the MMSI/IMO list cap is separate from the `area` cap.

Bounding boxes are `[minLat, minLon, maxLat, maxLon]`. Total box area and the number of MMSIs are capped by your tier (see Limits); a subscription over the cap gets an `error` frame and leaves the current subscription unchanged. Omitting `bbox`, `mmsi`, and `imo` means everything, which only a token without an `area` cap may do.

Subscriptions have no source selector apart from `own`. To restrict what your application uses, [filter the events you receive by `source`](/ais/build/#filter-sources).

Add `snapshot: true` to start with the last known state of every vessel that already matches: positions held up to 30 minutes, plus a static message when a name or ship type is known. Replayed frames keep their original `time` and do not count against your rate. Live events interleave with the replay, so a vessel can appear in both, but nothing falls in the gap. When the original message is no longer held, the frame is rebuilt from the vessel cache and marked `synthesized: true` with no `nmea` and no `id`.

Add `own: false` to leave out the data your token published. The stream then skips events whose `source` is `station:<sub>` or `peer:<sub>`, where `<sub>` is the `sub` from your `welcome` frame. This applies to the live stream and to the `snapshot`, but not to [test reports](#test-your-publisher). Without `own`, or with `own: true`, you get your own events like any others, so a feeder can watch its own coverage on the token it feeds with.

```json
{ "type": "subscribe", "bbox": [[41.2, -71.2, 42.0, -70.0]], "own": false }
```

#### `unsubscribe`

```json
{ "type": "unsubscribe" }
```

Stops events and keeps the socket open for publishing.

#### `register`

Creates a personal token in-band, equivalent to [`POST /v1/keys`](#post-v1-keys), with the same fields: sign it with the key, choose the key type with `alg`, ask for an expiry with `ttl`, and name the station if you like. An unsigned `register` is refused. Works on an anonymous socket only and shares that endpoint's rate limit.

```json
{
  "type": "register",
  "pubkey": "<base64url Ed25519 public key>",
  "bind_ip": false,
  "name": "Quissett Harbor",
  "ts": 1790000000,
  "sig": "<base64url Ed25519 signature>"
}
```

The reply is a `key` frame, and the connection is upgraded to the token's tier in place with a fresh `welcome`.

#### `publish`

Send what your receiver hears on the same socket. Needs a token. Each frame is answered in order with an `ack`.

```json
{"type": "publish", "nmea": ["!AIVDM,1,1,,A,13HOI:0P0000VOHLCnHQKwvL05Ip,0*23", "\\s:st1,c:1787234980*03\\!AIVDM,..."]}
{"type": "publish", "replay": true, "nmea": ["\\c:1787234980123*2A\\!AIVDM,..."]}
```

At most 1,000 sentences per frame and 6,000 per minute per key. Set `replay: true` when sending an offline backlog: sentences whose TAG `c:` time is more than 60 s old are archived and credited but not emitted live. Publishing is acceptance of the [contributor agreement](/ais/contributor-agreement/), which is part of the terms of use linked from `welcome.terms`.

##### Test your publisher

To test publishing, send reports with MMSI `980070007`. Only connections using your account's tokens receive them, on `/v1/stream` and `/v1/nmea`. They never appear on the public map, in vessel history, or in anyone else's stream, and they don't count toward contributor access. The raw archive keeps them with everything else you send. This is the only MMSI the [contributor agreement](/ais/contributor-agreement/) allows for made-up reports. If your token isn't linked to an account, only connections using that token receive them.

Subscribe before you publish. On one `/v1/stream` socket opened with your token, send these two frames:

```json
{"type": "subscribe", "mmsi": [980070007]}
{"type": "publish", "nmea": ["!AIVDO,1,1,,A,1>VbfMh00jJtG70Ggkv3Q2lt0000,0*3D"]}
```

You get two frames back, in either order: an [`ack`](#ack) for the publish, and the report itself as an [`event`](#event), shortened here:

```json
{"type": "ack", "n": 1, "undecoded": 0}
{"type": "event", "source": "station:<sub>", "nmea": ["!AIVDO,1,1,,A,1>VbfMh00jJtG70Ggkv3Q2lt0000,0*3D"], "mmsi": 980070007, "msg_type": "PositionReport", "lat": 41.501, "lon": -70.7, "...": "..."}
```

The `event` is the proof that your report was decoded. It arrives within your stream's `rate`, even when you repeat the same sentence or set `own: false`.

A test report can be `!AIVDO` or `!AIVDM`. In the `event`, `nmea` holds the sentence type you sent, except that a station's own UDP port turns `!AIVDO` into `!AIVDM`. [`/v1/nmea`](#stream-nmea) always sends the `VDM` form, so `!AIVDO` arrives as `!AIVDM`.

You can also publish one way and watch another. Send over this socket, MQTT, `POST /v1/receive`, or the UDP port your station gets from `POST /v1/udp-port`, and watch on a subscribed `/v1/stream` socket or [over HTTP](#stream-v1-sse). The MQTT session, the `POST /v1/receive` response and the UDP port don't return test reports.

If the `event` doesn't arrive:

- Check `undecoded` in the `ack`. If it isn't `0`, the server couldn't read the sentence: look for a wrong checksum or a character that doesn't belong. A letter `O` typed for the zero before the `*` looks right and can still have a matching checksum.
- Check that the connection you are watching sent its `subscribe` first. Publishing does not subscribe you, and a report sent before the subscription is not replayed, even with `snapshot: true`.
- Check that the subscription matches. Use `"mmsi": [980070007]`. A bounding box matches only reports with a position inside it. A position of exactly 0, 0 counts as no position, so that report has no `lat` or `lon` and no box matches it.
- Check the MMSI in your sentence by sending the example above. If the example comes back and yours does not, and `undecoded` is `0`, yours probably carries another MMSI.
- Check `n` in the `ack`. If it is lower than the number of sentences you sent, the server did not take the rest, usually because they were over a publish limit.
- Check for `replay: true`. A sentence whose TAG `c:` time is more than 60 s old is not emitted live, test reports included.
- Check that the watching connection uses the same token, or another token in the same account. Its `welcome` frame shows the token's `sub`, and a `role` of `anonymous` means no token was applied.
- Check where you are sending and watching. Reports sent to the shared UDP port `10110` carry no token, so they don't come back. A station's own UDP port drops GPS-generated reports, the `!AIVDO` sentences tagged `s:self`. `/v0/stream` never carries test reports, and `/v1/nmea` needs [contributor access or above](#limits).

Don't test with placeholders such as `123456789` or `111111111`, which are dropped, or with a made-up MMSI, which appears on the map as a real vessel.

### Messages you receive

#### `welcome`

The first frame on a WebSocket connection reports the token’s own `limits`. When several allowances are available, `allowances` lists them separately. Look for `allowance: "plan"` for paid access. The server chooses an allowance for each subscription, which may use a contributor or personal allowance instead.

```json
{
  "type": "welcome",
  "sub": "ed25519:abc...",
  "role": "personal",
  "feeder": false,
  "terms": "https://openwaters.io/terms/",
  "limits": {
    "conns": 2,
    "rate": 50,
    "area": 400,
    "mmsis": 50,
    "publish": true,
    "publish_per_min": 6000,
    "publish_frame": 1000,
    "connects_per_min": 20
  }
}
```

`conns` is concurrent streams, `rate` is messages a second per stream (excess events are thinned, and the stream stays up), `mmsis` is vessels followed by MMSI per subscription, and `area` is the total subscribed box area in square degrees (a 20°×20° box is 400, and MMSI-only subscriptions do not count). An absent limit is unlimited, and a `bbox` list, when present, names the boxes every subscription must fit inside. `feeder: true` means a personal token is currently earning the contributor tier. On an anonymous socket, `conns` and `connects_per_min` are shared by everyone behind your address.

#### `event`

One per decoded message, after duplicate detection across receivers.

```json
{
  "type": "event",
  "id": "15f3d25469c1de49dbcb36baea34eed6",
  "time": "2026-08-20T15:25:54.342871Z",
  "source": "kystverket",
  "license": "NLOD-2.0",
  "attribution": "Open Waters AIS (https://openwaters.io/ais/). Contains data under the Norwegian licence for Open Government data (NLOD) distributed by the Norwegian Coastal Administration.",
  "station": "kystverket/2573010",
  "channel": "A",
  "nmea": [
    "\\s:2573010,c:1787234980*03\\!BSVDM,1,1,,B,13noH:00000H@P@RSPEakGK@0D33,0*43"
  ],
  "mmsi": 257090090,
  "msg_type": "PositionReport",
  "lat": 59.88693333333333,
  "lon": 10.749376666666667,
  "message": {
    "MessageID": 1,
    "RepeatIndicator": 0,
    "UserID": 257090090,
    "Valid": true,
    "NavigationalStatus": 5,
    "...": "..."
  },
  "synthesized": false
}
```

- `msg_type` is the aisstream.io type name and `message` is the decoded payload, using go-ais field names (`UserID` is the MMSI).
- Position reports use `PositionReport`, `StandardClassBPositionReport`, `ExtendedClassBPositionReport`, `LongRangeAisBroadcastMessage`, `StandardSearchAndRescueAircraftReport`, `BaseStationReport`, or `AidsToNavigationReport`.
- `lat`/`lon` are the vessel's last known position, present on static messages too, so you can place every message on a map. Absent until a position has been heard.
- `position_at` is when that last known position was reported. It is present only when `lat`/`lon` come from an earlier message; without it, they are this message's own and `time` applies.
- `time` is when the message was transmitted: the source's timestamp when it is within 30 s of our receive time, else our receive time.
- `id` identifies the content, not the event. A static message rebroadcast unchanged every few minutes shares one `id`, so key events on `(id, time)`. Deduplicating on `id` alone drops the rebroadcasts.
- `source` and `station` say where it was heard: an open feed (`kystverket`, `barentswatch`, `digitraffic`; older data can also name `aishub` or `aisstream`, which no longer supply the network), an authenticated station (`station:<sub>`, whatever transport it fed over), a volunteer UDP receiver (`udp:<hash>`, or `mmsi:<n>` once it has sent its own position), or volunteer UDP receivers relayed by another AIS server on the network (`peer:<sub>`). `channel` is `A` or `B`, or empty when the source was not NMEA.
- `license` is the license tag of the event's source, such as `NLOD-2.0`, `CC-BY-4.0` or `CC0-1.0` (a volunteer reception), and `unspecified` when none is known. `attribution` is the credit line to display for that event's source, and it always opens with the Open Waters AIS credit. Each source's terms are in [licenses and attribution](/ais/faq/license/). To restrict an app to some sources, see [choose which data sources your app shows](/ais/build/#filter-sources).
- The kind of a source is the part of `source` before the first colon: `station` for every authenticated station, `udp` and `mmsi` for unauthenticated senders, `peer` for a relayed server, and the feed's own name for an open feed. Vessel tiles carry the kind alone.
- A `peer:<sub>` event's `station` is either the UDP sender the server relayed, `peer:<sub>/udp:<hash>` or `peer:<sub>/mmsi:<n>`, or just `peer:<sub>` when the network files all of that server's UDP senders as one station. These events are CC0 like other volunteer data. Treat them as low trust, like a `udp:` source, since no token vouches for the receiver behind them. Stations that feed that server with a token keep the source `station:<sub>`. Their `station` is `station:<sub>` or `station:<sub>/<receiver>`, such as `station:<sub>/station:<id>`. Don't assume either kind of `station` has a suffix.
- `nmea` holds the sentences as received, `!AIVDO` included, or a re-encoded `!AIVDM` when the source was JSON rather than NMEA. A station's own UDP port turns `!AIVDO` into `!AIVDM`.
- `synthesized` is `true` for anything not heard over VHF: a message rebuilt from a JSON source, a vessel's own GPS report, or a snapshot reconstruction. Skip these if you only want receptions.

#### Interpreting AIS fields

- **Missing names and particulars.** Position messages and static messages arrive separately. The network can hear positions before it hears a name, destination, or call sign. In vessel snapshots, fields that are unknown or that AIS marks unavailable are omitted. Leave them blank or show “Unknown”. Keep the MMSI as the identifier. For registered details, the vessel detail response reports field provenance separately from what the vessel broadcasts.
- **Navigation status.** This is the status the vessel reports, and crew can set it manually. An “at anchor” value can be stale or disagree with the observed motion. Check the report age and recent speed or positions before using it in an alert.
- **Position freshness.** Use `time` from position-report events. It uses the source timestamp if it is within 30 seconds of receipt and the network receive time otherwise. Static messages carry forward the last known coordinates, and `position_at` says when those were reported. On REST vessel snapshots, use `position_at` to show how old the last known position is; `seen` is the time of the last message of any kind.
- **Sources that report at different rates.** A receiver or feed that passes each message on as it is received delivers every transmission it hears. A feed that delivers snapshots at intervals sends positions that are already old when they arrive, so a vessel heard only through it updates less often than one a receiver hears directly. When two receivers report the same payload on the same channel with timestamps less than 10 seconds apart, the stream sends one event and counts the other copy. Read `source` and `station` on each event to see which source supplied a position, and `/v1/stats` or the [network page](/ais/network) for each source's current delay.
- **Position jumps.** The live stream can include bad fixes or timestamp errors. Flag improbable jumps in your app and keep the original timestamp and source for troubleshooting. The HTTP track response already omits positions that imply impossible speeds. A jump in the live data alone cannot establish why it happened.

#### `ack`

One per `publish` frame, in order.

```json
{ "type": "ack", "n": 3, "undecoded": 1 }
```

- `n` is the number of sentences the server took, readable or not. If it is lower than the number you sent, the server did not take the rest, usually because they were over a [publish limit](#publish). Send those again later.
- `undecoded` is how many of those `n` the server could not read as AIS: a bad checksum, blank or non-AIS text, impossible fragment numbers, or a payload that does not decode. Sending them again won't help. A multipart message that does not decode counts once, on the sentence that completes it.

An `undecoded` of `0` does not mean every report was shown. It leaves out a fragment whose other parts have not arrived, a report dropped for a placeholder MMSI, and the payload of a `replay` sentence too old to emit live, which is not decoded.

#### `key`

The reply to `register`: the new token and its claims, and `name_error` when a requested name was not stored.

```json
{ "type": "key", "token": "ak1....", "claims": { "...": "..." } }
```

#### `error`

```json
{ "type": "error", "error": "bbox not allowed for this key" }
```

A bad token or too many concurrent connections is followed by close 1008. A subscription or publish the tier does not allow is not; the socket stays open and the current subscription is unchanged. Inbound frames are limited to 256 KB, and a client that cannot keep up is closed with 1008 "client too slow".
