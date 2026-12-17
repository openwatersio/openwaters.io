// Ported from website/src/utils/analytics.ts (see website/ANALYTICS.md). Stations send pageviews and
// one custom event, the App Store `resource_handoff`; the AIS, checkout and contact events are not
// carried over.
import { APP_BASE } from "./site";

export const ANALYTICS_DOMAIN = "openwaters.io";
export const ANALYTICS_SCRIPT_PATH = `${APP_BASE}js/script`;
export const ANALYTICS_EVENT_PATH = `${APP_BASE}api/event`;
const ORIGIN = `https://${ANALYTICS_DOMAIN}`;

export function isAnalyticsHost(hostname: string): boolean {
  return (
    hostname === ANALYTICS_DOMAIN || hostname === `www.${ANALYTICS_DOMAIN}`
  );
}

const sources = [
  "google",
  "bing",
  "duckduckgo",
  "yahoo",
  "github",
  "linkedin",
  "chatgpt",
  "perplexity",
  "newsletter",
  "discord",
  "facebook",
  "reddit",
  "bluesky",
];
const campaigns: Record<string, readonly string[]> = {
  utm_source: sources,
  source: sources,
  ref: sources,
  utm_medium: ["organic", "social", "referral", "email", "newsletter"],
};
const referrers = [
  "google.com",
  "google.ca",
  "google.co.uk",
  "google.de",
  "google.fr",
  "bing.com",
  "duckduckgo.com",
  "yahoo.com",
  "github.com",
  "linkedin.com",
  "chatgpt.com",
  "perplexity.ai",
  "facebook.com",
  "reddit.com",
  "bsky.app",
  "discord.com",
  "cruisersforum.com",
  "npmjs.com",
];

type Payload = Record<string, unknown>;

// The one handoff stations send. Same labels as the website's map, so a Slackwater App Store click
// is one goal on every page; the page the event carries (/tides/en/_redacted/, /currents/en/_redacted/)
// tells the sources apart.
const resources: Record<string, { resource: string; action: string }> = {
  "https://apps.apple.com/app/slackwater-tides-current/id6813654837": {
    resource: "slackwater-app-store",
    action: "download",
  },
};

export type Action = {
  name: "resource_handoff";
  props: { resource: string; action: string };
};

/** The fixed labels for an exact allowlisted destination; the query and fragment are ignored. */
export function handoff(href: string): Action | null {
  try {
    const url = new URL(href, ORIGIN);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    // The review sheet shares the listing's address; it is not a download.
    if (url.searchParams.get("action") === "write-review") return null;
    const resource = resources[url.origin + url.pathname.replace(/\/$/, "")];
    return resource
      ? { name: "resource_handoff", props: { ...resource } }
      : null;
  } catch {
    return null;
  }
}

function handoffProps(
  value: unknown,
): { resource: string; action: string } | null {
  const props = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  const match = Object.values(resources).find(
    (item) => item.resource === props.resource && item.action === props.action,
  );
  return match ? { ...match } : null;
}

const KIND_ROOT = /^\/(tides|currents)\/en\//;

/**
 * Station pages are grouped by kind, as the website groups `/tides/stations/`:
 * no station is identified. Place and browse pages are listed in `pages`.
 */
function pageUrl(
  value: string,
  pages: readonly string[],
  acquisition = false,
): string | null {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      !isAnalyticsHost(url.host) ||
      url.username ||
      url.password
    )
      return null;
    let path = url.pathname;
    if (!path.endsWith("/")) path += "/";
    if (!pages.includes(path)) {
      const kind = KIND_ROOT.exec(path);
      path = kind ? `/${kind[1]}/en/_redacted/` : "/404/";
    }
    const clean = new URL(path, ORIGIN);
    if (acquisition)
      for (const [key, allowed] of Object.entries(campaigns)) {
        const value = url.searchParams.get(key)?.toLowerCase();
        if (value && allowed.includes(value))
          clean.searchParams.set(key, value);
      }
    return clean.href;
  } catch {
    return null;
  }
}

/** A page of this site outside the station pages is reduced to the site root, since only these pages' paths are known here. */
function referrer(value: unknown, pages: readonly string[]): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return null;
    if (isAnalyticsHost(url.host)) {
      const path = url.pathname.endsWith("/")
        ? url.pathname
        : `${url.pathname}/`;
      return KIND_ROOT.test(path) && url.protocol === "https:"
        ? pageUrl(value, pages)
        : `${ORIGIN}/`;
    }
    const host = referrers.find(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
    );
    return host ? `https://${host}/` : null;
  } catch {
    return null;
  }
}

/** Pageviews and the App Store handoff are sent; engagement is rebuilt from the sanitized pageview by the proxy. */
export function sanitizePayload(
  payload: Payload,
  pages: readonly string[],
): Payload | null {
  const url = typeof payload.u === "string" && pageUrl(payload.u, pages, true);
  if (!url) return null;
  const v = typeof payload.v === "number" ? payload.v : 36;
  if (payload.n === "pageview")
    return {
      n: "pageview",
      v,
      d: ANALYTICS_DOMAIN,
      u: url,
      r: referrer(payload.r, pages),
    };
  if (payload.n === "resource_handoff") {
    // No page is listed, so every station, place and directory page is grouped by kind: the
    // click carries no region, only the pageview that preceded it does.
    const props = handoffProps(payload.p);
    const grouped = pageUrl(payload.u as string, [], true);
    return props && grouped
      ? {
          n: "resource_handoff",
          v,
          d: ANALYTICS_DOMAIN,
          u: grouped,
          r: referrer(payload.r, []),
          p: props,
        }
      : null;
  }
  return null;
}

type Tracker = ((
  name: string,
  options?: { props: Record<string, string> },
) => void) & {
  q?: unknown[][];
  o?: Record<string, unknown>;
};
declare global {
  interface Window {
    plausible?: Tracker;
  }
}

let started = false;
export function startAnalytics(pages: readonly string[]): void {
  if (started || !isAnalyticsHost(window.location.hostname)) return;
  started = true;
  try {
    if (!window.plausible) {
      const queued: Tracker = (...args) => {
        queued.q!.push(args);
      };
      queued.q = [];
      window.plausible = queued;
    }
    // Configure before loading: site settings must never enable raw URL collectors.
    window.plausible.o = {
      endpoint: ANALYTICS_EVENT_PATH,
      outboundLinks: false,
      fileDownloads: false,
      formSubmissions: false,
      hashBasedRouting: false,
      transformRequest: (payload: Payload) => sanitizePayload(payload, pages),
    };
    const script = document.createElement("script");
    script.src = ANALYTICS_SCRIPT_PATH;
    script.async = true;
    script.referrerPolicy = "no-referrer";
    document.head.append(script);
    const activated = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        (event.type === "click" ? event.button !== 0 : event.button !== 1)
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const action = handoff(link.href);
      if (!action) return;
      try {
        window.plausible?.(action.name, { props: action.props });
      } catch {
        /* Analytics must not interrupt navigation. */
      }
    };
    document.addEventListener("click", activated);
    document.addEventListener("auxclick", activated);
  } catch {
    /* A blocked tracker must not affect navigation. */
  }
}
