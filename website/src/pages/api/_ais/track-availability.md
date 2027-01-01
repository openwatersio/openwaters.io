### Track availability

A single [track request](#get-v1-vessels-mmsi-track) can span up to 366 days. Set `from` and `to` to query an older period. On free access, a track that starts more than 7 days ago needs a [token from a free account](/account/ais/tokens), and there are [limits on older tracks](#older-tracks). Actual history depends on where and when receivers heard the vessel and which archives Open Waters has loaded. A request can return gaps or an empty track even when its dates are valid.

#### How far back can I look?

Start with [vessel details](#get-v1-vessels-mmsi). The vessel's `first_seen` is the earliest report the network holds for that MMSI, from live traffic or an archive. A first report may be static data without a position. Query the dates you need and inspect the returned positions and `attribution` to see what was recorded and which sources supplied it.

For example, the live API returned archive positions for these vessels on 3 December 2026:

- WSF Kennewick, MMSI 367479990, 1 October 2025 UTC, from U.S. Coast Guard Nationwide AIS via MarineCadastre.
- Copenhagen, MMSI 219423000, 1 October 2025 UTC, from the Danish Maritime Authority.

To run the first one, replace `<token>` with a token from your account:

```sh
curl -H "Authorization: Bearer <token>" \
  "https://ais.openwaters.io/v1/vessels/367479990/track?from=2025-10-01T00:00:00Z&to=2025-10-02T00:00:00Z&interval=30m&limit=10"
```

These are verified examples for two vessels on one date. Coverage for other vessels, regions, and dates can differ.

#### Can I export a region or fleet in bulk?

The public track endpoint serves one vessel per request as GeoJSON or GPX. For a historical dataset across a region or fleet, [contact Open Waters](/contact/) with the area or vessel list, UTC date range, desired interval or format, and intended use. Source availability and [data terms](/ais/faq/license/) apply to exports.

#### What if a vessel changed MMSI or name?

A ship can keep its IMO number while changing flag and MMSI. A track request by IMO resolves to one MMSI and does not join earlier identities. When multiple recently heard MMSIs match, the API can return HTTP 300 with candidates. Check `Content-Location` on a successful IMO lookup for the resolved MMSI. Once you have verified the old and new MMSIs, query each for the relevant dates and keep the MMSI on each result.

A track dates the positions it returns. Its vessel name and other identity fields can reflect the service's known vessel record. They do not describe what name, call sign, or IMO was reported at each position timestamp. For historical identity, use a dated source that records the identity for that period.
