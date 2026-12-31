/** First segments under /tides/ that are this site's own pages. */
export const WEBSITE_TIDE_PAGES = [
  "harmonics",
  "database",
  "slackwater",
  "stations",
  "neaps",
] as const;

/**
 * True for /tides, /tides/, /currents, /currents/… and any /tides/<x>/… whose <x> is
 * not one of this site's pages: the stations Worker answers those.
 */
export function isStationPath(pathname: string): boolean {
  if (pathname === "/currents" || pathname.startsWith("/currents/"))
    return true;
  if (pathname === "/tides" || pathname === "/tides/") return true;
  if (!pathname.startsWith("/tides/")) return false;
  const first = pathname.slice("/tides/".length).split("/", 1)[0];
  return (
    first !== "" && !(WEBSITE_TIDE_PAGES as readonly string[]).includes(first)
  );
}

/** The part of the STATIONS service binding the Worker uses. */
export interface StationsBinding {
  fetch: (request: Request) => Promise<Response>;
}

/** The stations Worker's answer for a station path, or undefined for any other request. */
export function routeToStations(
  request: Request,
  stations: StationsBinding,
): Promise<Response> | undefined {
  return isStationPath(new URL(request.url).pathname)
    ? stations.fetch(request)
    : undefined;
}
