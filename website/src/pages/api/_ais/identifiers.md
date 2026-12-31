### Vessel identifiers

A vessel can be found by name, MMSI, IMO number, or ENI. Its call sign is returned but cannot be searched.

| Identifier | Find a vessel by it                                                                                              | Returned as          |
| ---------- | ---------------------------------------------------------------------------------------------------------------- | -------------------- |
| Name       | `q`, a case-insensitive prefix of at least 2 characters                                                          | `name`               |
| MMSI       | `mmsi=`, `/v1/vessels/{mmsi}`, or `q` with digits, which matches the start of the MMSI                           | on every vessel      |
| IMO number | `imo=`, `/v1/vessels/{imo}`, or `q` as `IMO 9241061`. Contributor and partner tokens only, see [Limits](#limits) | `imo`, to every tier |
| ENI        | `eni=`, or `q` as `ENI 02103547`. Open to every caller, see [Inland vessels by ENI](#inland-vessels-by-eni)      | `eni`                |
| Call sign  | not searchable                                                                                                   | `callsign`           |

A bare eight-digit `q` also finds the vessels reporting that ENI, ahead of the MMSI matches. With contributor or partner access, a bare seven-digit `q` does the same for an IMO number; for other callers it stays an MMSI search. A name search returns at most 50 vessels, most recently heard first or nearest first when the request gives `around`, and only vessels with a known position. The vessel search endpoint rejects unknown query parameters. Each of `name`, `imo`, `callsign` and `eni` is present only when the vessel sent it, and a vessel heard for the first time may lack them until its static data arrives.

These identifiers are as the vessel broadcast them. One IMO number or ENI can be reported by several vessels, so a lookup by either can return more than one.
