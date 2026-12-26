# Almanac MCP server

Answers questions about the Sun, Moon, seasons and eclipses from [Almanac](https://github.com/openwatersio/almanac), for 1950 through 2100. It is a stateless Streamable HTTP server at `https://api.openwaters.io/sky/mcp`, with no account or key. [Setup for each assistant](https://openwaters.io/sky/mcp/) is on the website. It uses no network service; everything is computed in the Worker.

## Tools

| Tool                    | Answers                                                                       |
| ----------------------- | ----------------------------------------------------------------------------- |
| `get_moon`              | Distance, phase and position at a time, with altitude and azimuth for a place |
| `get_sun`               | Distance and position at a time, with altitude and azimuth for a place        |
| `find_moon_events`      | Phases, perigees and apogees in up to 366 days                                |
| `find_rise_set`         | Sun or Moon rise and set for a place in up to 31 days, with optional twilight |
| `find_seasons`          | Equinoxes, solstices, perihelion and aphelion in up to ten years              |
| `find_eclipses`         | Lunar and solar eclipses in up to ten years, worldwide or for a place         |
| `compare_moon_distance` | How a perigee, apogee, full moon or new moon ranks by distance                |

Times are UTC. Inputs are dates (`2026-12-24`) or times with an offset (`2026-12-24T08:32Z`). Moon and eclipse answers carry an `orbit_url` that opens [the Moon's orbit page](https://openwaters.io/sky/moon/orbit/) at that time.

## Accuracy

Each answer states its own accuracy, from [Almanac's contract](https://github.com/openwatersio/almanac/blob/main/docs/CONTRACT.md). Two limits shape the tools:

- A Moon distance can be off by 70 km, so `compare_moon_distance` treats two events within 140 km as too close to call.
- Perihelion and aphelion times differ from the US Naval Observatory's by a median of 21 minutes and at most 121, over all 302 from 1950 through 2100. The contract claims no accuracy for them.

The model assumes the Moon keeps to its known pattern of motion. It can show that a close approach was predictable, but it cannot show that the real orbit is stable, and the tool says so.

## Develop

```sh
npm run dev -w mcp      # http://localhost:3002/sky/mcp
npm run build -w mcp    # type check
npm test -w mcp
```

`src/distances.json` holds every perigee, apogee, full moon and new moon, because finding them takes too long for each request. The scripts above and every deploy rebuild it from the installed Almanac, so it is not committed.

`registerSkyTools` in `src/tools.ts` adds the tools to any MCP server, so another Open Waters server can offer them beside its own.
