Run one [AIS WebSocket](/api/ais/#stream-v1) in your backend and let your web or mobile app fetch `GET /api/vessels` from that backend. This example watches the area around Helsinki and keeps only Fintraffic Digitraffic vessel positions. Check the [source terms](/ais/#license) before changing the allowlist. The stream deduplicates reports across sources, so filtering can reduce coverage.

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
    headers: token ? { Authorization: `Bearer ${token}` } : {},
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

    const { mmsi, lat, lon, time, source } = event;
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
      report: { mmsi, lat, lon, time, source },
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

Keep `source` with each position for attribution. For this filtered feed, credit [Fintraffic / digitraffic.fi](https://www.digitraffic.fi/en/terms-of-service/) and link to [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Indicate any changes you made to the data. See [display and redistribution](/ais/#display-and-redistribution) for where those credits belong.
