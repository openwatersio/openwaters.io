import assert from "node:assert/strict";
import { test } from "node:test";

import { proxyAnalytics as proxy } from "./analytics-proxy.ts";

const proxyAnalytics = (request: Request) => proxy(request, ["/ais/pricing/"]);

test("the first-party script route serves the Open Waters tracker", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async (_url: string) =>
      new Response("tracker", {
        headers: { "content-type": "application/javascript" },
      }),
  );
  const response = await proxyAnalytics(
    new Request("https://openwaters.io/js/script"),
  );

  assert.equal(await response?.text(), "tracker");
  const redirected = await proxyAnalytics(
    new Request("https://openwaters.io/js/script/"),
  );
  assert.equal(await redirected?.text(), "tracker");
  assert.equal(response?.headers.get("content-type"), "application/javascript");
  assert.equal(
    fetch.mock.calls[0].arguments[0],
    "https://plausible.io/js/pa-CnBZo6s5P3gQNuI-h-gdb.js",
  );
});

test("the event route forwards the payload and visitor headers without credentials or a raw referrer", async (t) => {
  let forwarded: Request | undefined;
  t.mock.method(globalThis, "fetch", async (request: Request) => {
    forwarded = request;
    return new Response("{}", {
      status: 202,
      headers: { "set-cookie": "upstream=value" },
    });
  });
  const body =
    '{"n":"pageview","d":"openwaters.io","u":"https://openwaters.io/ais/pricing/?key=secret","domain":"other.example","props":{"data":"secret"}}';
  const response = await proxyAnalytics(
    new Request("https://www.openwaters.io/api/event?key=secret", {
      method: "POST",
      headers: {
        authorization: "Bearer secret",
        cookie: "session=secret",
        referer: "https://www.openwaters.io/ais/pricing/?key=secret",
        forwarded: "for=203.0.113.88",
        "x-real-ip": "203.0.113.88",
        "x-plausible-ip": "203.0.113.88",
        "x-forwarded-for": "203.0.113.88",
        "cf-connecting-ip": "192.0.2.1",
        "content-type": "text/plain",
        "user-agent": "Example browser",
      },
      body,
    }),
  );

  assert.ok(forwarded);
  assert.equal(forwarded.url, "https://plausible.io/api/event");
  assert.equal(forwarded.method, "POST");
  assert.deepEqual(await forwarded.json(), {
    n: "pageview",
    v: 36,
    d: "openwaters.io",
    u: "https://openwaters.io/ais/pricing/",
    r: null,
  });
  assert.equal(forwarded.headers.get("cf-connecting-ip"), "192.0.2.1");
  assert.equal(forwarded.headers.get("x-forwarded-for"), "192.0.2.1");
  assert.equal(forwarded.headers.get("user-agent"), "Example browser");
  assert.equal(forwarded.headers.get("content-type"), "text/plain");
  for (const header of [
    "authorization",
    "cookie",
    "referer",
    "forwarded",
    "x-real-ip",
    "x-plausible-ip",
  ]) {
    assert.equal(forwarded.headers.has(header), false);
  }
  assert.equal(response?.status, 202);
  assert.equal(response?.headers.has("set-cookie"), false);
});

test("the proxy rejects other methods and leaves normal site routes alone", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response());
  assert.equal(
    (await proxyAnalytics(new Request("https://openwaters.io/api/event")))
      ?.status,
    405,
  );
  assert.equal(
    proxyAnalytics(new Request("https://openwaters.io/ais/pricing/")),
    undefined,
  );
  assert.equal(fetch.mock.callCount(), 0);
});

test("upstream redirects stay behind the proxy", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, _init: RequestInit) =>
      Response.redirect("https://plausible.io/other"),
  );

  const response = await proxyAnalytics(
    new Request("https://openwaters.io/js/script"),
  );

  assert.equal(response?.status, 502);
  assert.equal(response?.headers.has("location"), false);
  assert.equal(fetch.mock.calls[0].arguments[1].redirect, "manual");
});

test("the event proxy accepts only small JSON payloads for the Open Waters property", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response());
  for (const [contentType, body, status] of [
    ["text/plain", '{"d":"other.example"}', 400],
    ["text/plain", '{"d":"openwaters.io"}' + " ".repeat(8192), 413],
    ["text/plain", "not JSON", 400],
    ["text/plain", "null", 400],
    ["text/html", '{"d":"openwaters.io"}', 415],
  ] as const) {
    const request = new Request("https://openwaters.io/api/event", {
      method: "POST",
      headers: { "content-type": contentType },
      body,
    });
    assert.equal((await proxyAnalytics(request))?.status, status);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("network errors and upstream failures return a non-cacheable bad gateway", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string | Request) => {
    if (typeof url === "string") throw new TypeError("network error");
    return new Response("unavailable", {
      status: 503,
      headers: { "cache-control": "public, max-age=3600" },
    });
  });
  const requests = [
    new Request("https://openwaters.io/js/script"),
    new Request("https://openwaters.io/api/event", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"n":"pageview","d":"openwaters.io","u":"https://openwaters.io/ais/pricing/"}',
    }),
  ];
  for (const request of requests) {
    const response = await proxyAnalytics(request);
    assert.equal(response?.status, 502);
    assert.equal(response?.headers.get("cache-control"), "no-store");
  }
});

test("engagement sanitizes the URL and caps scroll depth at 100%", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (request: Request) => {
    assert.deepEqual(await request.json(), {
      n: "engagement",
      v: 37,
      d: "openwaters.io",
      u: "https://openwaters.io/ais/pricing/",
      e: 4500,
      sd: 100,
    });
    return new Response(null, { status: 202 });
  });
  const body = JSON.stringify({
    n: "engagement",
    v: 37,
    d: "openwaters.io",
    u: "https://openwaters.io/ais/pricing/?key=secret",
    p: { secret: "private" },
    e: 4500,
    sd: 104,
  });
  const response = await proxyAnalytics(
    new Request("https://openwaters.io/api/event", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body,
    }),
  );
  assert.equal(response?.status, 202);
  assert.equal(fetch.mock.callCount(), 1);
});

test("preview hosts cannot submit events to the live Plausible property", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response());
  const request = new Request("https://preview.workers.dev/api/event", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: '{"n":"pageview","d":"openwaters.io","u":"https://openwaters.io/ais/pricing/"}',
  });
  assert.equal((await proxyAnalytics(request))?.status, 404);
  assert.equal(fetch.mock.callCount(), 0);
});
