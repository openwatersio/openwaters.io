// Ported from website/src/utils/analytics-proxy.ts; keep the two in step.
import {
  ANALYTICS_DOMAIN,
  ANALYTICS_EVENT_PATH,
  ANALYTICS_SCRIPT_PATH,
  isAnalyticsHost,
  sanitizePayload,
} from "./analytics";

const SCRIPT = "https://plausible.io/js/pa-CnBZo6s5P3gQNuI-h-gdb.js";
const EVENT = "https://plausible.io/api/event";
const MAX_EVENT_BYTES = 8_192;
const EVENT_HEADERS = new Set([
  "accept",
  "accept-language",
  "cache-control",
  "cf-connecting-ip",
  "content-type",
  "origin",
  "pragma",
  "user-agent",
]);

export function proxyAnalytics(
  request: Request,
  pages: readonly string[],
): Promise<Response> | undefined {
  const { hostname, pathname } = new URL(request.url);
  switch (pathname) {
    case ANALYTICS_SCRIPT_PATH:
    case `${ANALYTICS_SCRIPT_PATH}/`:
      return request.method === "GET"
        ? fetchPlausible(SCRIPT)
        : methodNotAllowed("GET");
    case ANALYTICS_EVENT_PATH:
      if (!isAnalyticsHost(hostname)) {
        return Promise.resolve(new Response(null, { status: 404 }));
      }
      return request.method === "POST"
        ? forwardEvent(request, pages)
        : methodNotAllowed("POST");
  }
}

function methodNotAllowed(allow: string): Promise<Response> {
  return Promise.resolve(
    new Response(null, { status: 405, headers: { allow } }),
  );
}

async function forwardEvent(
  request: Request,
  pages: readonly string[],
): Promise<Response> {
  const type = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase();
  if (type !== "text/plain" && type !== "application/json") {
    return new Response(null, { status: 415 });
  }
  if (!request.body) return new Response(null, { status: 400 });

  const reader = request.body.getReader();
  const bytes = new Uint8Array(MAX_EVENT_BYTES);
  let length = 0;
  let payload: Record<string, unknown> | null;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (length + value.byteLength > bytes.byteLength) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    const body = new TextDecoder("utf-8", { fatal: true }).decode(
      bytes.subarray(0, length),
    );
    payload = sanitizeEvent(JSON.parse(body), pages);
  } catch {
    return new Response(null, { status: 400 });
  }

  if (!payload) return new Response(null, { status: 400 });

  const headers = new Headers();
  for (const [name, value] of request.headers) {
    if (
      EVENT_HEADERS.has(name) ||
      name.startsWith("sec-ch-ua") ||
      name.startsWith("sec-fetch-")
    ) {
      headers.set(name, value);
    }
  }
  const visitorIp = headers.get("cf-connecting-ip");
  if (visitorIp) headers.set("x-forwarded-for", visitorIp);
  return fetchPlausible(
    new Request(EVENT, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    }),
  );
}

function sanitizeEvent(value: unknown, pages: readonly string[]) {
  if (typeof value !== "object" || value === null) return null;
  const event = value as Record<string, unknown>;
  if (event.d !== ANALYTICS_DOMAIN) return null;
  if (event.n !== "engagement") return sanitizePayload(event, pages);
  const page = sanitizePayload(
    { n: "pageview", u: event.u, v: event.v },
    pages,
  );
  const { e, sd } = event;
  if (
    !page ||
    typeof e !== "number" ||
    !Number.isSafeInteger(e) ||
    e < 0 ||
    typeof sd !== "number" ||
    !Number.isInteger(sd) ||
    sd < 0
  )
    return null;
  return {
    n: "engagement",
    v: page.v,
    d: page.d,
    u: page.u,
    e,
    sd: Math.min(sd, 100),
  };
}

function badGateway(): Response {
  return new Response(null, {
    status: 502,
    headers: { "cache-control": "no-store" },
  });
}

async function fetchPlausible(request: Request | string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(request, { redirect: "manual" });
  } catch {
    return badGateway();
  }
  if (
    (response.status >= 300 && response.status < 400) ||
    response.status >= 500
  ) {
    return badGateway();
  }
  const result = new Response(response.body, response);
  result.headers.delete("set-cookie");
  return result;
}
