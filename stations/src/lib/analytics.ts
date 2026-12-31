// Ported from website/src/utils/analytics.ts (see website/ANALYTICS.md). Stations have no custom
// events, so the handoff map, contact events and click handlers are not carried over.
import { APP_BASE, LANGS } from "./site";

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

const KIND_ROOT = new RegExp(`^/(tides|currents)/(${LANGS.join("|")})/`);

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
      path = kind ? `/${kind[1]}/${kind[2]}/_redacted/` : "/404/";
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
      const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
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

/** Only pageviews are sent; engagement is rebuilt from the sanitized pageview by the proxy. */
export function sanitizePayload(
  payload: Payload,
  pages: readonly string[],
  canonicalPath?: string,
): Payload | null {
  const url = typeof payload.u === "string" && pageUrl(payload.u, canonicalPath ? [...pages, canonicalPath] : pages, true);
  if (payload.n !== "pageview" || !url) return null;
  return {
    n: "pageview",
    v: typeof payload.v === "number" ? payload.v : 36,
    d: ANALYTICS_DOMAIN,
    u: url,
    r: referrer(payload.r, pages),
  };
}

type Tracker = ((name: string) => void) & {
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
      transformRequest: (payload: Payload) => {
        // Read the route's canonical link on each navigation. Only the Worker
        // needs the full list of published paths to verify the event.
        const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        return sanitizePayload(payload, pages, canonical ? new URL(canonical.href).pathname : undefined);
      },
    };
    const script = document.createElement("script");
    script.src = ANALYTICS_SCRIPT_PATH;
    script.async = true;
    script.referrerPolicy = "no-referrer";
    document.head.append(script);
  } catch {
    /* A blocked tracker must not affect navigation. */
  }
}
