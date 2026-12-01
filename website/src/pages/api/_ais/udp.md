Point your receiver at the bare hostname `udp.ais.openwaters.io` and port `10110`. If your software takes one destination field, enter `udp.ais.openwaters.io:10110`. Leave out URL prefixes such as `https://` and any trailing slash. If no station appears, check that format first, then [check reception](/ais/contribute/#check). No token or sign-up is required to send. AIS-catcher, rtl-ais, and most other decoders can send UDP out of the box:

```
AIS-catcher -u udp.ais.openwaters.io 10110
```

Send newline-separated NMEA (`!AIVDM`, `!AIVDO`, `!BSVDM`, and friends, TAG blocks welcome, lines up to 4 KB), at up to 500 sentences a second. Your station appears as `udp:<hash>` (never your address), or as `mmsi:<n>` once it has sent its own `!AIVDO` position.

**Want credit for what you contribute?** Create a [personal token](#authentication) with `bind_ip: true` from the same address. The station then counts toward that token's contributor tier, which raises your stream limits and opens the raw NMEA feed.

UDP is unauthenticated, so it is the lowest-trust path. Your messages show on the map and in the streams with their `source`, but they are forwarded to AISHub and the raw NMEA feed only while a trusted source has heard the same vessel within the last hour. As with every source, a position more than 10 nm from the vessel's last known position that also implies more than 120 knots is archived rather than shown, and a position of exactly (0, 0) is treated as "not available" rather than a fix.
