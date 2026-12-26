import assert from "node:assert/strict";
import { test } from "node:test";
import {
  handoff,
  sanitizePayload,
  startAnalytics,
  track,
} from "./analytics.ts";

const pages = ["/", "/ais/", "/ais/pricing/", "/api/ais/", "/contact/"];

test("analytics removes unreviewed URL, referrer, property and payload fields", () => {
  const clean = sanitizePayload(
    {
      n: "pageview",
      v: 36,
      d: "evil.example",
      u: "https://openwaters.io/ais/pricing/?key=SECRET&bbox=48,-123&source=SECRET&utm_source=github&utm_medium=referral&utm_campaign=SECRET#SECRET",
      r: "https://github.com/private/SECRET?token=SECRET#SECRET",
      p: { token: "SECRET" },
      $: { amount: "SECRET" },
      m: "SECRET",
      h: "SECRET",
    },
    pages,
  );
  assert.deepEqual(clean, {
    n: "pageview",
    v: 36,
    d: "openwaters.io",
    u: "https://openwaters.io/ais/pricing/?utm_source=github&utm_medium=referral",
    r: "https://github.com/",
  });
  assert.doesNotMatch(JSON.stringify(clean), /SECRET|48|-123/);
});

test("analytics groups identifying and unknown paths and drops unapproved referrers", () => {
  for (const [path, expected] of [
    ["/ais/vessels/123456789-private-name", "/ais/vessels/_redacted/"],
    ["/ais/stations/station:ed25519:SECRET", "/ais/stations/_redacted/"],
    ["/tides/stations/noaa/SECRET/", "/tides/stations/_redacted/"],
    ["/tides/en/ca/bc/victoria-SECRET/", "/tides/en/_redacted/"],
    ["/currents/en/us/wa/SECRET/", "/currents/en/_redacted/"],
    ["/SECRET/", "/404/"],
  ]) {
    const clean = sanitizePayload(
      {
        n: "pageview",
        u: `https://openwaters.io${path}?lat=48&lon=-123#SECRET`,
        r: "https://SECRET.example/SECRET",
      },
      pages,
    );
    assert.equal(clean?.u, `https://openwaters.io${expected}`);
    assert.equal(clean?.r, null);
  }
  // A referrer from the station pages is grouped the way the stations' own analytics groups it.
  assert.equal(
    sanitizePayload(
      {
        n: "pageview",
        u: "https://openwaters.io/ais/",
        r: "https://openwaters.io/tides/en/ca/bc/victoria-SECRET/",
      },
      pages,
    )?.r,
    "https://openwaters.io/tides/en/_redacted/",
  );
  assert.equal(
    sanitizePayload(
      {
        n: "pageview",
        u: "https://openwaters.io/ais/",
        r: "https://openwaters.io/ais/pricing/?key=SECRET",
      },
      pages,
    )?.r,
    "https://openwaters.io/ais/pricing/",
  );
  assert.equal(
    sanitizePayload(
      {
        n: "pageview",
        u: "https://openwaters.io/ais/",
        r: "https://private.google.com/search?q=SECRET",
      },
      pages,
    )?.r,
    "https://google.com/",
  );
});

test("analytics takes the account page's events under one account page", () => {
  const account = {
    v: 36,
    d: "openwaters.io",
    u: "https://openwaters.io/account/ais/stations/SECRET?key=SECRET#SECRET",
    r: "https://openwaters.io/account/ais/stations/SECRET",
  };
  assert.deepEqual(
    sanitizePayload(
      {
        ...account,
        n: "ais_token_issued",
        p: { operation: "initial", token: "SECRET" },
      },
      pages,
    ),
    {
      n: "ais_token_issued",
      v: 36,
      d: "openwaters.io",
      u: "https://openwaters.io/account/",
      r: "https://openwaters.io/account/",
      p: { operation: "initial" },
    },
  );
  assert.deepEqual(
    sanitizePayload(
      {
        ...account,
        n: "ais_station_receiving_observed",
        p: { station: "SECRET" },
      },
      pages,
    ),
    {
      n: "ais_station_receiving_observed",
      v: 36,
      d: "openwaters.io",
      u: "https://openwaters.io/account/",
      r: "https://openwaters.io/account/",
    },
  );
  for (const operation of ["reissue", "SECRET", undefined])
    assert.equal(
      sanitizePayload(
        { ...account, n: "ais_token_issued", p: { operation } },
        pages,
      ),
      null,
    );
});

test("analytics counts every account page as one page", () => {
  const account = {
    v: 36,
    d: "openwaters.io",
    u: "https://openwaters.io/account/ais/stations/SECRET?key=SECRET#SECRET",
    r: "https://openwaters.io/account/ais/stations/SECRET",
  };
  assert.deepEqual(
    sanitizePayload(
      {
        ...account,
        n: "ais_token_issued",
        p: { operation: "initial", token: "SECRET" },
      },
      pages,
    ),
    {
      n: "ais_token_issued",
      v: 36,
      d: "openwaters.io",
      u: "https://openwaters.io/account/",
      r: "https://openwaters.io/account/",
      p: { operation: "initial" },
    },
  );
  for (const u of [
    "https://openwaters.io/account",
    "https://www.openwaters.io/account/ais/tokens",
    "https://openwaters.io/account/../account/ais/stations/SECRET",
  ])
    assert.equal(
      sanitizePayload(
        { ...account, u, n: "ais_station_receiving_observed" },
        pages,
      )?.u,
      "https://openwaters.io/account/",
    );
  assert.equal(
    sanitizePayload(
      { ...account, u: "https://openwaters.io/accountx/SECRET", n: "pageview" },
      pages,
    )?.u,
    "https://openwaters.io/404/",
  );
});

test("analytics only sends defined events and enumerated properties", () => {
  const base = {
    u: "https://openwaters.io/ais/pricing/?token=SECRET",
    r: "",
    v: 36,
  };
  assert.equal(sanitizePayload({ ...base, n: "SECRET" }, pages), null);
  assert.equal(
    sanitizePayload(
      {
        ...base,
        n: "Outbound Link: Click",
        p: { url: "https://SECRET.example" },
      },
      pages,
    ),
    null,
  );
  assert.deepEqual(
    sanitizePayload(
      {
        ...base,
        n: "ais_checkout_started",
        p: {
          plan: "fleet",
          interval: "annual",
          url: "https://buy.stripe.com/SECRET",
        },
      },
      pages,
    ),
    {
      n: "ais_checkout_started",
      v: 36,
      d: "openwaters.io",
      u: "https://openwaters.io/ais/pricing/",
      r: null,
      p: { plan: "fleet", interval: "annual" },
    },
  );
  for (const p of [
    { plan: "SECRET", interval: "annual" },
    { plan: "fleet", interval: "SECRET" },
    { plan: ["fleet"], interval: "annual" },
    { plan: "fleet", interval: ["annual"] },
    { plan: 1, interval: "annual" },
    { plan: "fleet", interval: null },
  ])
    assert.equal(
      sanitizePayload({ ...base, n: "ais_checkout_started", p }, pages),
      null,
    );
  assert.equal(
    sanitizePayload(
      { ...base, n: "pageview", u: "https://evil.example/ais/" },
      pages,
    ),
    null,
  );
});

test("resource and contact handoffs use fixed labels instead of destination strings", () => {
  assert.deepEqual(
    handoff(
      "https://apps.apple.com/app/slackwater-tides-current/id6813654837?pt=128699520&ct=openwaters-app-page",
      "/apps/slackwater/",
    ),
    {
      name: "resource_handoff",
      props: { resource: "slackwater-app-store", action: "download" },
    },
  );
  assert.deepEqual(
    handoff(
      "https://www.npmjs.com/package/signalk-aiscast?token=SECRET#SECRET",
      "/ais/signalk/",
    ),
    {
      name: "resource_handoff",
      props: { resource: "signalk-package", action: "package" },
    },
  );
  assert.deepEqual(
    handoff(
      "https://github.com/openwatersio/slackwater-database/releases",
      "/tides/database/",
    ),
    {
      name: "resource_handoff",
      props: { resource: "tide-database-releases", action: "download" },
    },
  );
  assert.deepEqual(
    handoff(
      "https://tiles.openwaters.io/seascape/manifest.json?bbox=SECRET",
      "/charts/seascape/",
    ),
    {
      name: "resource_handoff",
      props: { resource: "seascape-manifest", action: "manifest" },
    },
  );
  assert.deepEqual(
    handoff(
      "https://cursor.com/en/install-mcp?name=open-waters-ais&config=SECRET",
      "/ais/mcp/",
    ),
    {
      name: "resource_handoff",
      props: { resource: "ais-mcp-cursor", action: "install" },
    },
  );
  assert.deepEqual(
    handoff("https://claude.ai/directory/open-waters-ais", "/ais/mcp/"),
    {
      name: "resource_handoff",
      props: { resource: "ais-mcp-claude", action: "install" },
    },
  );
  assert.deepEqual(
    handoff("https://claude.ai/directory/open-waters-almanac", "/sky/mcp/"),
    {
      name: "resource_handoff",
      props: { resource: "almanac-mcp-claude", action: "install" },
    },
  );
  assert.deepEqual(
    handoff("mailto:hello@openwaters.io?body=SECRET", "/ais/pricing/"),
    { name: "contact_started", props: { context: "site" } },
  );
  for (const href of [
    "/api/ais/",
    "https://evil.example/",
    "javascript:SECRET",
    "mailto:SECRET@example.com",
    "https://SECRET@github.com/openwatersio/aiscast",
    "https://github.com/openwatersio/aiscast/issues/SECRET",
  ]) {
    assert.equal(handoff(href, "/ais/"), null);
  }
});

test("deferred tracking queues early events and installs one privacy-safe set of handlers", () => {
  const listeners = new Map<string, (event: unknown) => void>();
  const scripts: any[] = [];
  class Link {
    href: string;
    dataset: Record<string, string>;
    constructor(href: string, dataset: Record<string, string> = {}) {
      this.href = href;
      this.dataset = dataset;
    }
    closest() {
      return this;
    }
  }
  const win = {
    location: { hostname: "openwaters.io", pathname: "/ais/pricing/" },
    plausible: undefined as any,
  };
  const originals = Object.getOwnPropertyDescriptors(globalThis);
  Object.defineProperties(globalThis, {
    window: { configurable: true, value: win },
    document: {
      configurable: true,
      value: {
        createElement: () => ({}),
        head: { append: (script: unknown) => scripts.push(script) },
        addEventListener: (name: string, handler: (event: unknown) => void) => {
          assert.equal(listeners.has(name), false);
          listeners.set(name, handler);
        },
      },
    },
    Element: { configurable: true, value: Link },
    HTMLAnchorElement: { configurable: true, value: Link },
  });
  try {
    track("contact_started", { context: "contact" });
    startAnalytics(pages);
    startAnalytics(pages);
    assert.equal(scripts.length, 1);
    assert.equal(scripts[0].referrerPolicy, "no-referrer");
    assert.equal(scripts[0].src, "/js/script");
    assert.equal(win.plausible.o.endpoint, "/api/event");
    assert.equal(win.plausible.o.outboundLinks, false);
    assert.equal(win.plausible.o.fileDownloads, false);
    assert.equal(win.plausible.o.formSubmissions, false);
    const event = (
      href: string,
      extra = {},
      dataset: Record<string, string> = {},
    ) => ({
      type: "click",
      button: 0,
      target: new Link(href, dataset),
      defaultPrevented: false,
      ...extra,
    });
    listeners.get("click")!(event("mailto:hello@openwaters.io?body=SECRET"));
    listeners.get("auxclick")!(
      event("https://www.npmjs.com/package/signalk-aiscast", {
        type: "auxclick",
        button: 1,
      }),
    );
    listeners.get("click")!(
      event("https://github.com/openwatersio/aiscast", {
        defaultPrevented: true,
      }),
    );
    listeners.get("auxclick")!(
      event("https://github.com/openwatersio/aiscast", {
        type: "auxclick",
        button: 2,
      }),
    );
    listeners.get("click")!(event("/api/ais/"));
    listeners.get("click")!(
      event(
        "https://buy.stripe.com/SECRET",
        {},
        { aisPlan: "region", aisInterval: "monthly" },
      ),
    );
    assert.deepEqual(win.plausible.q, [
      ["contact_started", { props: { context: "contact" } }],
      ["contact_started", { props: { context: "site" } }],
      [
        "resource_handoff",
        { props: { resource: "signalk-package", action: "package" } },
      ],
      [
        "ais_checkout_started",
        { props: { plan: "region", interval: "monthly" } },
      ],
    ]);
    const payload = win.plausible.o.transformRequest({
      n: "pageview",
      u: "https://openwaters.io/ais/pricing/?key=SECRET",
      r: "https://SECRET.example/",
    });
    assert.equal(payload.u, "https://openwaters.io/ais/pricing/");
    assert.equal(payload.r, null);
    win.plausible = () => {
      throw Error("tracker blocked");
    };
    assert.doesNotThrow(() => track("contact_started", { context: "contact" }));
  } finally {
    for (const name of ["window", "document", "Element", "HTMLAnchorElement"]) {
      if (originals[name])
        Object.defineProperty(globalThis, name, originals[name]);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});
