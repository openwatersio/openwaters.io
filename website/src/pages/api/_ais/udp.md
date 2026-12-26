Point your receiver at the bare hostname `udp.ais.openwaters.io` and port `10110`. If your software takes one destination field, enter `udp.ais.openwaters.io:10110`. Leave out URL prefixes such as `https://` and any trailing slash. If no station appears, check that format first, then [check reception](/ais/contribute/#check). No token or sign-up is required to send. AIS-catcher, rtl-ais, and most other decoders can send UDP out of the box:

```
AIS-catcher -u udp.ais.openwaters.io 10110
```

Send newline-separated NMEA (`!AIVDM`, `!AIVDO`, `!BSVDM`, and friends, TAG blocks welcome, lines up to 4 KB), at up to 500 sentences a second. Your station appears as `udp:<hash>` (never your address), or as `mmsi:<n>` once it has sent its own `!AIVDO` position. The `udp:` name is a keyed hash of the address the datagrams come from, so it changes when that address changes, and receivers behind one public address share one station. A receiver that can only send UDP can have a port of its own: [`POST /v1/udp-port`](#post-v1-udp-port) with a personal token files everything sent to it under the token's station, from any address.

**Want credit for what you contribute?** Link the station to your Open Waters account by [the address it sends from](/ais/contribute/#udp-credit). Its messages then count toward contributor limits for every token in the account, which raise your stream limits and open the raw NMEA feed. Without an account, request a personal token from the same address with [`POST /v1/keys`](#post-v1-keys) and `bind_ip: true`, and the station counts toward that token. A station that sends its own position as `!AIVDO` can do neither, and needs to send with a token.

UDP is unauthenticated, so it is the lowest-trust path. Your messages show on the map and in the streams with their `source`, but they reach the raw NMEA feed only while a trusted source has heard the same vessel within the last hour. As with every source, a position more than 10 nm from the vessel's last known position that also implies more than 120 knots is archived rather than shown, and a position of exactly (0, 0) is treated as "not available" rather than a fix.
