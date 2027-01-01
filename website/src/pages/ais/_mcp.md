## What you can ask

**Track your fleet.** Where was MMSI 257123000 last heard? What destination and ETA did Viking Cinderella report? Which of these ten vessels has not reported in the last half hour?

**Explore track history.** Where did Viking Cinderella sail yesterday? Show the track for MMSI 257123000 over the past week and mark gaps where the vessel went unheard. Plot that track from 08:00 to 12:00 UTC yesterday, with at most one position every five minutes.

**Monitor your waters.** What is in the port of Rotterdam right now? List the tankers in the Great Belt. Is anything within five miles of 59.9 N, 10.7 E? What is around the ferry Pearl Seaways?

**Check coverage.** Do you cover the Gulf of Mexico? How fresh is the data around Helsinki? Which stations hear Bergen?

Area and radius searches show vessels whose position was reported in the last 30 minutes. Searches by name or MMSI can return older positions. Coverage depends on what the receivers hear, so check the time of each position. For continuous updates, use the [WebSocket stream](/api/ais/#stream-v1). For navigation and collision avoidance, use onboard instruments and official charts.

## Add it to your assistant

**Claude.ai and Claude Desktop:** Open Waters AIS is in Claude's connector directory. Open [its listing](https://claude.ai/directory/open-waters-ais) and connect it. To add it by hand instead, go to Customize → Connectors, add a custom web connector named **Open Waters AIS**, enter `https://ais.openwaters.io/mcp`, and choose **No sign-in** if prompted. On Team and Enterprise plans, an organization owner can add it in organization settings. [Claude's custom connector guide](https://claude.com/docs/connectors/custom/add-unlisted)

**ChatGPT:** On the web, turn on Developer mode in Settings, then create an app with the server URL `https://ais.openwaters.io/mcp` and no authentication. Developer mode needs a paid plan, and in a Business, Enterprise, or Edu workspace an admin may have to allow it first.

**Claude Code:**

```
claude mcp add --transport http open-waters-ais https://ais.openwaters.io/mcp
```

**Cursor:** [Install in Cursor](https://cursor.com/en/install-mcp?name=open-waters-ais&config=eyJ1cmwiOiJodHRwczovL2Fpcy5vcGVud2F0ZXJzLmlvL21jcCJ9), or edit `~/.cursor/mcp.json` and add an entry to `mcpServers`:

```json
{
  "mcpServers": {
    "open-waters-ais": {
      "type": "http",
      "url": "https://ais.openwaters.io/mcp"
    }
  }
}
```

**VS Code:** [Install in VS Code](https://vscode.dev/redirect/mcp/install?name=open-waters-ais&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fais.openwaters.io%2Fmcp%22%7D), or edit `.vscode/mcp.json` and add an entry to `servers`:

```json
{
  "servers": {
    "open-waters-ais": {
      "type": "http",
      "url": "https://ais.openwaters.io/mcp"
    }
  }
}
```

**Gemini CLI:** Edit `~/.gemini/settings.json`, and add an entry to `mcpServers`:

```json
{
  "mcpServers": {
    "open-waters-ais": { "httpUrl": "https://ais.openwaters.io/mcp" }
  }
}
```

**Ask your agent.** Most agents that can edit their own configuration will do this for you. Tell Claude Code, Cursor, or whatever you use: "Add the Open Waters AIS MCP server at https://ais.openwaters.io/mcp". Check that it chose the Streamable HTTP transport with no authentication.

**Any other client:** Streamable HTTP, stateless, plain JSON responses. One request with no session works, which is also the quickest way to see what a tool returns:

```
curl -X POST https://ais.openwaters.io/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"find_vessels_near","arguments":{"lat":59.9,"lon":10.7,"radius_nm":5}}}'
```

## Tokens and limits

Anonymous calls can search an area of up to 100 square degrees (about 10° by 10°) or look up 10 MMSIs at a time. A [free personal token](/account/ais/tokens) raises those limits to 400 square degrees and 50 MMSIs. Looking up a vessel by IMO number requires access to the raw NMEA feed. Contributors (the server calls this the feeder tier) and partners have that access. Every tier can see the IMO number when a vessel reports one. Looking up an inland vessel by its ENI, the eight-digit European vessel number, is open to every tier, with or without a token. See [Limits](/api/ais/#limits) for the access tiers.

Send the token as an `Authorization: Bearer` header. Where to put it depends on the client:

- **Claude Code:** add `--header "Authorization: Bearer <token>"` to the `claude mcp add` command.
- **Cursor, VS Code, and Gemini CLI:** add `"headers": { "Authorization": "Bearer <token>" }` to the server entry.
- **Claude.ai and Claude Desktop:** if your custom connector has a **Request headers** section, choose **No sign-in** and set `Authorization` to `Bearer <token>`. Otherwise, use anonymous access.
- **ChatGPT:** use anonymous access, which reads tracks from the last 7 days.

Never put the token in the URL. A credential in a query string ends up in logs and browser history, and the MCP specification forbids it.

Each tool call counts toward the HTTP limit of 120 requests per minute. Calls that answer an area, a radius, a list of vessels, or a track also count against the [area and track limits](/api/ais/#limits): 20 area and list calls and 12 track calls a minute without a token, and 60 area and list calls with a personal token. Tracks that start more than 48 hours ago have [limits of their own](/api/ais/#older-tracks) on free access. For contributors and partners, these calls count toward the 120 only. Area, radius, and name searches return up to 50 vessels by default. Set `limit` to request up to 200 vessels.

## Tools

The server provides six read-only tools.

| Tool                     | Answers                                                                                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_vessels`            | Last report and available particulars by MMSI, including destination and ETA. Lists identifiers the network has never heard. Accepts ENIs from every tier, and IMO numbers if you have raw-feed access.              |
| `find_vessels_in_area`   | What is inside a bounding box, newest report first, with optional kind and ship-type filters.                                                                                                                        |
| `find_vessels_near`      | What is within a radius of up to 50 NM of a point or of another vessel, nearest first, with distance and bearing.                                                                                                    |
| `search_vessels_by_name` | MMSIs and last known positions for vessels whose names contain the search text, regardless of when they last reported. `ENI 02103547` finds the vessels reporting that ENI.                                          |
| `get_vessel_track`       | Positions heard from one vessel, oldest first, with gaps marked in the default track. Covers the last 24 hours by default or a requested span of up to 366 days. Going back more than 7 days needs an account token. |
| `get_coverage`           | Reporting sources and stations, feed delays, and vessel counts for an area. Counts cover the last 30 minutes by default. Use `max_age` to include older reports.                                                     |

Tracks by MMSI that start in the last 7 days need no token. To go back further, send a token from a [free account](/account/ais/tokens). On free access, tracks that start more than 48 hours ago cover 100 different vessels in any 30 days. Contributors and paid plans have neither limit. The 366-day limit is the maximum span of one request. The returned track covers only the positions the network recorded for that vessel and can have gaps. For anonymous and personal calls with evenly spaced intervals, requests reaching back more than 48 hours have their sampling interval rounded up to whole minutes.

A track returns up to 50 positions by default. Set `limit` to request up to 200 positions per call, even for a 366-day range. The default track keeps the points that show the shape of the route. If the server simplifies it further or leaves out older positions to stay within its limits, it sets `truncated`. With `interval_minutes`, it keeps the newest positions when more match than the limit. Request a shorter time range for more detail.

Vessel rows carry `position_at` and `position_age_s`, the time and age of the position, and `seen` and `age_s`, the time and age of the last message of any kind. They also name the source and station that heard that last message. When available, they include the flag, ship type, navigational status, IMO number, ENI, call sign, destination, ETA, draught, and dimensions. The area, radius, and name searches take a `flag` filter, an ISO 3166-1 alpha-2 code such as `NO` or `MH`. When displaying vessels or tracks, include the source credits in `attribution`. For registered particulars from `get_vessels`, `provenance` identifies the source of each field and `sources` supplies its credit and license.
