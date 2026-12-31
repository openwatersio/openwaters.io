## What you can ask

**The Moon tonight.** What phase is the Moon in? How far away is it? How high will it be from Lisbon at 22:00?

**Rise and set.** When does the Sun rise in Victoria, BC tomorrow? When is nautical dusk at 48.5 N, 123 W this week? What nights this month does the Moon set before midnight?

**What is unusual.** Was the full moon on December 24, 2026 unusually close? When was the Moon last closer, and when will it be again?

**Seasons and eclipses.** When is the next equinox? Which eclipses can I see from Madrid before 2030? Is the Moon up for all of the next lunar eclipse in Sydney?

Answers cover 1950 through 2100. They are calculated, not observed, so weather and hills can change what you see. Not for navigation.

## Add it to your assistant

**Claude.ai and Claude Desktop:** Open Waters Almanac is in Claude's connector directory. Open [its listing](https://claude.ai/directory/open-waters-almanac) and connect it. To add it by hand instead, go to Customize → Connectors, add a custom web connector named **Open Waters Almanac**, enter `https://api.openwaters.io/sky/mcp`, and choose **No sign-in** if prompted. On Team and Enterprise plans, an organization owner can add it in organization settings. [Claude's custom connector guide](https://claude.com/docs/connectors/custom/add-unlisted)

**ChatGPT:** On the web, turn on Developer mode in Settings, then create an app with the server URL `https://api.openwaters.io/sky/mcp` and no authentication. Developer mode needs a paid plan, and in a Business, Enterprise, or Edu workspace an admin may have to allow it first.

**Claude Code:**

```
claude mcp add --transport http open-waters-almanac https://api.openwaters.io/sky/mcp
```

**Cursor:** Edit `~/.cursor/mcp.json` and add an entry to `mcpServers`:

```json
{
  "mcpServers": {
    "open-waters-almanac": {
      "type": "http",
      "url": "https://api.openwaters.io/sky/mcp"
    }
  }
}
```

**VS Code:** Edit `.vscode/mcp.json` and add an entry to `servers`:

```json
{
  "servers": {
    "open-waters-almanac": {
      "type": "http",
      "url": "https://api.openwaters.io/sky/mcp"
    }
  }
}
```

**Gemini CLI:** Edit `~/.gemini/settings.json`, and add an entry to `mcpServers`:

```json
{
  "mcpServers": {
    "open-waters-almanac": { "httpUrl": "https://api.openwaters.io/sky/mcp" }
  }
}
```

**Any other client:** Streamable HTTP, stateless, plain JSON responses. One request with no session works, which is also the quickest way to see what a tool returns:

```
curl -X POST https://api.openwaters.io/sky/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_moon","arguments":{"time":"2026-12-24T08:32Z"}}}'
```

## Tools

The server provides seven read-only tools.

| Tool                    | Answers                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `get_moon`              | The Moon's distance, phase and position at a time, with its altitude and azimuth for a place.                    |
| `get_sun`               | The Sun's distance and position at a time, with its altitude and azimuth for a place.                            |
| `find_moon_events`      | New, quarter and full moons, perigees and apogees, with the Moon's distance at each, in up to 366 days.          |
| `find_rise_set`         | When the Sun or Moon rises and sets at a place in up to 31 days, with civil, nautical and astronomical twilight. |
| `find_seasons`          | Equinoxes, solstices, perihelion and aphelion in up to ten years.                                                |
| `find_eclipses`         | Lunar and solar eclipses in up to ten years, worldwide or as seen from a place.                                  |
| `compare_moon_distance` | How a perigee, apogee, full moon or new moon ranks by distance, with the last and next one closer or farther.    |

Times are in UTC. Each answer states its own accuracy, and `compare_moon_distance` marks differences too small to be sure of. Many Moon and eclipse answers include a link that opens [the Moon's orbit](/sky/moon/orbit/) at that time.
