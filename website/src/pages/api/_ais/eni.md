### Inland vessels by ENI

An inland vessel on a European waterway carries an ENI, the eight-digit European vessel identification number painted on its hull. Most inland vessels have no IMO number, so the ENI is how their operators and the people who work with them name a vessel. A vessel broadcasts its ENI in the Inland AIS static message, and the vessels the API returns carry it as `eni` when the network knows it. The ENI is a string, since its leading zeros are part of the number.

Find vessels by ENI on [`/v1/vessels`](#get-v1-vessels). Like every answer from that endpoint, it lists only vessels with a known position:

- `eni=02103547,04812030` names vessels by a comma-separated list of ENIs. It combines with `bbox`, `mmsi`, and `imo`, and a vessel matching any of them is returned.
- `q=ENI%2002103547` (`ENI 02103547` before URL encoding) finds only the vessels reporting that ENI. A bare eight digits, such as `q=02103547`, lists the vessels reporting it as an ENI first, then the vessels whose MMSI starts with those digits.

ENI lookup is open to every caller, with or without a token. Lookup by IMO number is not: it needs contributor access or a partner token (see [Limits](#limits)). Each ENI counts once against the same vessel list cap as an MMSI. An ENI is typed into a transponder by hand, so a copied configuration or a placeholder can be reported by several vessels at once. Each ENI answers with the vessels that reported it. When more reported it than the cap in the parameter's description, the most recently heard are kept and the response sets `truncated`. The response does not sort them by when they were heard.

A vessel has an ENI only when a source that delivers the binary AIS message has heard its Inland AIS static message, such as volunteer stations and Kystverket. AISHub, Digitraffic, and BarentsWatch deliver decoded fields without the binary message, so a vessel heard only through them has no ENI.

The [stream](#stream-v1), over WebSocket and Server-Sent Events, and the vector tiles don't take `eni`, and refuse a request that names one with an error. To follow an inland vessel live, look up its MMSI by ENI and subscribe by MMSI.

The [MCP server](#mcp)'s `get_vessels` tool takes an `eni` list, and `search_vessels_by_name` reads an ENI search the same way as `q`.
