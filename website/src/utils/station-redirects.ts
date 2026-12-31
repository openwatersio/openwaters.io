export type Kind = "tide" | "current";

const ORIGIN = "https://openwaters.io";

export interface Route {
  path: string;
  stationIds: string[];
}

interface StationRecord {
  kind?: string;
  license?: { commercial_use?: boolean };
  harmonic_constituents?: unknown[];
  current?: { offsets?: unknown };
  source?: { name?: string };
  legacy_id?: string;
}

export interface Database {
  stationRoutes: (kind: Kind) => Route[];
  byId: (id: string) => StationRecord | undefined;
  accepted: { id: string }[];
}

const KIND_ROOT: Record<Kind, string> = {
  tide: "/tides/",
  current: "/currents/",
};

/**
 * Whether the station pages publish a page at this route's path.
 *
 * Mirrors loadCatalogue in stations/src/lib/catalogue.ts and chsStations in
 * stations/src/lib/registry.ts: a provider row (`noaa/…`, `ticon/…`) that the quality pass
 * accepts, is licensed for commercial use, and can be predicted; or any curated
 * CHS record the database routes, gate or tide port, since the page fetches CHS
 * predictions in the browser. If stations/ changes this rule, a station here
 * redirects to its place page instead, or to a missing page
 * (`npm run check:station-redirects` catches both).
 */
export function hasPage(
  kind: Kind,
  route: Route,
  db: Database,
  accepted: Set<string>,
): boolean {
  return route.stationIds.some((id) => {
    const record = db.byId(id);
    if (!record) return false;
    // A curated CHS record has the id `chs/<code>`, whichever kind of station it is.
    if (record.source?.name === "Canadian Hydrographic Service") return true;
    if (!id.includes("/")) return false;
    const predictable =
      (record.harmonic_constituents ?? []).length > 0 ||
      (kind === "current" && Boolean(record.current?.offsets));
    return (
      accepted.has(id) && Boolean(record.license?.commercial_use) && predictable
    );
  });
}

export interface Targets {
  /** Station id to the station's own page. */
  pages: Record<string, string>;
  /** Station id to the place page or directory standing in for a missing page. */
  fallbacks: Record<string, string>;
}

/**
 * Maps every routed station id to its database path.
 *
 * A station without a page goes to the nearest place page above it (its
 * subdivision, then its country), which exists exactly when some published station
 * sits under it, and otherwise to the kind's directory.
 */
export function stationTargets(db: Database): Targets {
  const accepted = new Set(db.accepted.map((s) => s.id));
  const routes = (["tide", "current"] as Kind[]).flatMap((kind) =>
    db.stationRoutes(kind).map((route) => ({
      kind,
      route,
      page: hasPage(kind, route, db, accepted),
    })),
  );

  const places = new Set<string>();
  for (const { route, page } of routes) {
    if (page) for (const parent of ancestors(route.path)) places.add(parent);
  }

  const targets: Targets = { pages: {}, fallbacks: {} };
  for (const { kind, route, page } of routes) {
    const fallback =
      ancestors(route.path).find((p) => places.has(p)) ?? KIND_ROOT[kind];
    for (const id of route.stationIds) {
      const put = (key: string) => {
        if (page) targets.pages[key] ??= route.path;
        else targets.fallbacks[key] ??= fallback;
      };
      put(id);
      // Published links name a CHS station by its former `chs-<slug>` id.
      const legacy = db.byId(id)?.legacy_id;
      if (legacy) put(legacy);
    }
  }
  return targets;
}

/** "/tides/us/pa/bridesburg/" -> ["/tides/us/pa/", "/tides/us/"], nearest first. */
const ancestors = (path: string) => {
  const parts = path.split("/").filter(Boolean);
  const out: string[] = [];
  for (let i = parts.length - 1; i > 1; i--) {
    out.push(`/${parts.slice(0, i).join("/")}/`);
  }
  return out;
};

const STATION_PATH = /^\/tides\/stations(?:\/(.*?))?\/?$/;

const lookup = (map: Record<string, string>, id: string) =>
  Object.hasOwn(map, id) ? map[id] : undefined;

/** "/tides/us/pa/bridesburg/" -> "/tides/en/us/pa/bridesburg/": the kind, the language, the rest. */
const inLanguageFolder = (path: string) =>
  path.replace(/^\/([^/]+)\//, "/$1/en/");

/**
 * Where an openwaters.io station URL goes on the station pages, or null when the URL
 * is not under /tides/stations.
 *
 * Always temporary: English is the only language folder today, and a later release
 * answers with the reader's own language instead. A station without a page goes to the
 * place page above it, and an unknown id or the index to the tide finder.
 */
export function stationRedirect(url: URL, targets: Targets): Response | null {
  const match = STATION_PATH.exec(url.pathname);
  if (!match) return null;
  const to = (path: string) =>
    new Response(null, {
      status: 302,
      headers: { location: `${ORIGIN}${inLanguageFolder(path)}${url.search}` },
    });
  let id: string;
  try {
    id = decodeURIComponent(match[1] ?? "");
  } catch {
    return to(KIND_ROOT.tide);
  }
  if (!id) return to(KIND_ROOT.tide);
  const target = lookup(targets.pages, id) ?? lookup(targets.fallbacks, id);
  return to(target ?? KIND_ROOT.tide);
}
