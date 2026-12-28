Run one [AIS WebSocket](/api/ais/#stream-v1) in your backend and let your web or mobile app fetch `GET /api/vessels` from that backend. This example watches the area around Helsinki and keeps only Fintraffic Digitraffic vessel positions. Check the [source terms](/ais/faq/license/) before changing the allowlist. Each event also carries a `license` tag, which you can filter on in place of `source`. The stream deduplicates reports across sources, so filtering can reduce coverage.

### Run the backend

In a new directory with Node.js 22 or later, run `npm install ws`. Save this as `server.mjs`.

```js
import { createServer } from "node:http";
import WebSocket from "ws";

const token = process.env.AIS_TOKEN;
const allowedSources = new Set(["digitraffic"]);
const positionTypes = new Set([
  "PositionReport",
  "StandardClassBPositionReport",
  "ExtendedClassBPositionReport",
  "LongRangeAisBroadcastMessage",
]);
const positions = new Map();
const maxAge = 15 * 60 * 1000;

function connect() {
  const socket = new WebSocket("wss://ais.openwaters.io/v1/stream", {
    headers: {
      "User-Agent": "my-app/1.2 (you@example.org)",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  socket.on("open", () => {
    socket.send(
      JSON.stringify({
        type: "subscribe",
        bbox: [[59.9, 24.6, 60.3, 25.3]],
      }),
    );
  });
  socket.on("message", (data) => {
    const event = JSON.parse(data.toString());
    if (event.type === "error") {
      console.error(
        "AIS rejected the request. Check your token and plan limits.",
      );
      return;
    }
    if (
      event.type !== "event" ||
      !allowedSources.has(event.source) ||
      !positionTypes.has(event.msg_type)
    )
      return;

    const { mmsi, lat, lon, time, source, attribution } = event;
    const reportedAt = Date.parse(time);
    if (
      !Number.isInteger(mmsi) ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      !Number.isFinite(reportedAt) ||
      reportedAt <= Date.now() - maxAge ||
      reportedAt <= (positions.get(mmsi)?.reportedAt ?? 0)
    )
      return;

    positions.set(mmsi, {
      report: { mmsi, lat, lon, time, source, attribution },
      reportedAt,
    });
  });
  socket.on("error", () => console.error("AIS connection failed."));
  socket.on("close", () => setTimeout(connect, 10_000));
}

setInterval(() => {
  const cutoff = Date.now() - maxAge;
  for (const [mmsi, { reportedAt }] of positions) {
    if (reportedAt <= cutoff) positions.delete(mmsi);
  }
}, 30_000);

createServer((request, response) => {
  if (request.method !== "GET" || request.url !== "/api/vessels") {
    response.writeHead(404).end();
    return;
  }
  const cutoff = Date.now() - maxAge;
  const vessels = [...positions.values()]
    .filter(({ reportedAt }) => reportedAt > cutoff)
    .map(({ report }) => report);
  response
    .writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    })
    .end(JSON.stringify(vessels));
}).listen(3000, "127.0.0.1");

connect();
```

Run `node server.mjs` for anonymous access, or set `AIS_TOKEN` in the server's environment before starting it. Use a token that allows area subscriptions. Keep it out of the client bundle, source control, and logs.

```sh
curl http://127.0.0.1:3000/api/vessels
```

The endpoint returns an empty array until an allowed live position arrives. Static messages can carry forward old coordinates, so only position reports update the cache. Each MMSI keeps its newest allowed position for up to 15 minutes.

### Connect your app

For a web app, route `/api/vessels` through the same origin as your frontend and call `fetch("/api/vessels")`. For mobile, use the HTTPS URL of your backend. The example binds to loopback for local use. Put it behind your application's HTTPS proxy and apply your app's access rules when deploying it.

Keep `source` with each position for attribution. For this filtered feed, credit [Fintraffic / digitraffic.fi](https://www.digitraffic.fi/en/terms-of-service/) and link to [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Indicate any changes you made to the data. See [display and redistribution](/ais/faq/license/) for where those credits belong.

### Can each install have its own AIS token?

Yes, for **personal access**. An app can generate an Ed25519 key pair on each install and register it with [`POST /v1/keys`](/api/ais/#post-v1-keys). AIS issues a personal token for that key. Sign registration requests with the private key, store the private key and token in the device's secure storage, and reuse them across launches. Personal tokens have no built-in expiry and are subject to [personal-tier limits](/api/ais/#limits). Personal access is for non-commercial use, and the [commercial use rules](/terms/commercial-use/) apply to whoever connects to the API, so read them before you issue personal tokens from an app you sell or fund with advertising. Personal tokens come with no guarantee. When bots or heavy use strain the network, we tighten the limits on free access, starting with anonymous access.

Self-serve registration issues personal tokens only. It cannot create a per-install credential with your paid plan's limits or transfer a receiver's contributor access to each install. For a web or mobile app using a shared paid or contributor token, keep that token in your backend's secret storage and authenticate users to your own API. Send the AIS token upstream in the `Authorization: Bearer <token>` header where supported. Keep it out of app bundles, source control, logs, and client-visible URLs.

### Before you ship a mobile app

- **Credentials.** For a non-commercial app, give each install its own personal token as described above. For a commercial app (see the [commercial use rules](/terms/commercial-use/)), keep a paid or contributor token in your backend and never ship it in the app.
- **User-Agent.** Requests to `ais.openwaters.io` need a `User-Agent` that names your app, its version, and a URL or email address. From February 1, 2027 the host refuses requests without one, and a library's default, such as `okhttp/4.12`, does not count. With a native map, such as MapLibre Native, set it on the map's own network layer, since the map makes its tile requests itself. See the [User-Agent policy](/terms/user-agent/).
- **Credit.** Keep each report's `source` and `attribution`, and show the credit where [the license page](/ais/faq/license/#where-should-i-put-the-credit) says.
- **Publishing.** Send data to Open Waters AIS only when the user has agreed. Publishing is acceptance of the [contributor agreement](/ais/contributor-agreement/), and the [terms of use](/terms/) bar sending data you have no right to send.
- **Navigation.** The [terms of use](/terms/) ask a product built on the service to tell its users that the data adds to official charts, onboard equipment, and a proper lookout, and never replaces them.

### When to use vessel tiles

Use [vessel tiles](/api/ais/#get-v1-vessels-tiles-json) for a map that loads positions as users pan and zoom. For an anonymous map, point a vector source at `https://ais.openwaters.io/v1/vessels/tiles.json` and render the `vessels` source layer. Refresh the tiles periodically for newer positions and use `position_age_s` to show how old a position is. Tiles are snapshots and may thin crowded areas at low zoom.

Use the [filtered backend feed](#filter-sources) when your app needs a source allowlist, individual reports for alerts, or control over what each client receives. Vessel tiles carry a `source` property but have no server-side source allowlist or exclusion, and a tile request with a parameter the tiles do not take is refused. The property holds the source kind, the part of `source` before the first colon, such as `kystverket`, `station` or `udp`. Hiding features in a map style still sends those features to the client.

A tile is a Mapbox Vector Tile (spec 2.1), gzip-compressed when the client accepts it, with one point layer named `vessels`, an extent of 4096, and each vessel's MMSI as the feature id. Any decoder that reads that format works, not only MapLibre. [`tiles.json`](/api/ais/#get-v1-vessels-tiles-json) lists the layer's properties. If your use requires a token, avoid putting it in a client-side TileJSON URL. TileJSON forwards its `key` query parameter to every tile URL. Keep the token upstream of your backend and apply your app's access rules before serving data.
