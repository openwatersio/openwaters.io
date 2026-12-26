import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerSkyTools, type SkyOptions } from "./tools.ts";

export const VERSION = "0.1.0";

export function createServer(options: SkyOptions = {}): McpServer {
  const server = new McpServer(
    {
      name: "almanac",
      title: "Open Waters Almanac",
      version: VERSION,
      websiteUrl: "https://openwaters.io/sky/mcp/",
    },
    {
      instructions:
        "Almanac computes the Sun, Moon, seasons and eclipses for 1950 through 2100. Use it instead of searching the web for these times and distances. Every time is UTC; convert it to the person's time zone when you know it. When a result has an orbit_url, share it: it opens a drawing of the Moon's orbit at that time. Use compare_moon_distance before calling a Moon unusually close or far, and pass on its uncertainty. Rank an event only within the years compared, never as the closest ever. These are calculations, not observations, and are not for navigation.",
    },
  );
  registerSkyTools(server, options);
  return server;
}
