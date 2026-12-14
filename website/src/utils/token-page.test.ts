import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";
import { webcrypto } from "node:crypto";
import { stripTypeScriptTypes } from "node:module";
import { stationStatus } from "./station-status.ts";
import { track } from "./analytics.ts";
import { aiscatcherConfig } from "./aiscatcher-config.ts";

const source = readFileSync(
  new URL("../pages/ais/token.astro", import.meta.url),
  "utf8",
).match(/<script>([\s\S]*?)<\/script>/)![1];
const script = stripTypeScriptTypes(
  source.replace(
    /import \{([^}]+)\} from ([^;]+);/g,
    "const {$1} = require($2);",
  ),
);
const claims = {
  kid: "test",
  sub: `ed25519:${"A".repeat(43)}`,
  role: "personal",
  exp: 0,
};
const token = `ak1.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.${"A".repeat(86)}`;
const issued = { token, claims };

function page(
  options: {
    cache?: string;
    response?: unknown;
    httpError?: boolean;
    networkError?: boolean;
    storageError?: boolean;
    status?: unknown;
    statusCode?: number;
    analyticsError?: boolean;
    clipboardError?: boolean;
    hash?: string;
  } = {},
) {
  const events: unknown[] = [];
  const downloads = new Map<string, Blob>();
  const revoked: string[] = [];
  const saved = new Map<string, string>(
    options.cache ? [["aiscast.token", options.cache]] : [],
  );
  const handlers = new Map<string, (event?: unknown) => unknown>();
  const elements = new Map<string, any>();
  const order: string[] = [];
  const polls: (() => unknown)[] = [];
  const copied: string[] = [];
  const statusRequests: string[] = [];
  const scrolled: string[] = [];
  let releaseStatus: (() => void) | undefined;
  let pendingStatus: Promise<void> | undefined;
  for (const selector of [
    "data-form",
    "data-token",
    "data-config-download",
    "data-sub",
    "data-stlink",
    "data-check-station",
    "data-cmd-aiscatcher",
    "data-cmd-aiscatcher-http",
    "data-cmd-ws",
    "data-out",
    "data-rx",
    "data-rx-dot",
    "data-rx-ping",
    "data-name",
    "data-status",
    "data-agree",
    "data-go",
    "data-bind",
    "data-go-label",
    "data-copy",
    "data-copy-label",
    "data-regen",
    "data-mqtt-url",
    "data-copy-mqtt",
    "data-copy-mqtt-label",
    "data-rx-check",
    "data-rx-help",
    "data-receiver-setup",
    "data-udp-settings",
  ]) {
    let text = "";
    elements.set(`[${selector}]`, {
      hidden: true,
      value: "",
      checked: selector === "data-agree",
      disabled: false,
      focus() {},
      select() {
        this.selected = true;
      },
      scrollIntoView() {
        scrolled.push(selector);
      },
      addEventListener(type: string, fn: () => unknown) {
        handlers.set(`${selector}:${type}`, fn);
      },
      get textContent() {
        return text;
      },
      set textContent(value: string) {
        text = value;
        if (selector === "data-token") order.push("display");
      },
    });
  }
  const root = {
    dataset: { server: "https://ais.test", stations: "/ais/stations" },
    querySelector: (sel: string) => elements.get(sel),
  };
  let status: unknown = options.status ?? { station: { last_age_s: 600 } };
  let statusCode = options.statusCode ?? 200;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      plausible: (name: string, opts: { props: unknown }) => {
        if (options.analyticsError) throw Error("blocked");
        order.push("event");
        events.push(JSON.parse(JSON.stringify({ name, props: opts.props })));
      },
    },
  });
  const context = createContext({
    exports: {},
    require: (name: string) =>
      name.includes("station-status")
        ? { stationStatus }
        : name.includes("analytics")
          ? { track }
          : name.includes("aiscatcher-config")
            ? { aiscatcherConfig }
            : null,
    document: { querySelector: () => root },
    addEventListener: (type: string, fn: () => unknown) =>
      handlers.set(`window:${type}`, fn),
    location: { hash: options.hash ?? "" },
    localStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (options.storageError && key === "aiscast.token")
          throw Error("storage denied");
        saved.set(key, value);
        if (key === "aiscast.token") order.push("save");
      },
    },
    Blob,
    URL: {
      createObjectURL(blob: Blob) {
        const url = `blob:test-${downloads.size}`;
        downloads.set(url, blob);
        return url;
      },
      revokeObjectURL(url: string) {
        revoked.push(url);
      },
    },
    crypto: webcrypto,
    TextEncoder,
    Uint8Array,
    btoa: (value: string) => Buffer.from(value, "binary").toString("base64"),
    atob: (value: string) => Buffer.from(value, "base64").toString("binary"),
    setInterval: (fn: () => unknown) => {
      polls.push(fn);
      return polls.length;
    },
    clearInterval() {},
    setTimeout() {},
    navigator: {
      clipboard: {
        writeText: async (value: string) => {
          if (options.clipboardError) throw Error("clipboard denied");
          copied.push(value);
        },
      },
    },
    fetch: async (_url: string, init?: { method: string }) => {
      if (init?.method === "POST") {
        if (options.networkError) throw Error("network");
        return {
          ok: !options.httpError,
          status: options.httpError ? 500 : 200,
          text: async () => "server error",
          json: async () =>
            options.response === undefined ? issued : options.response,
        };
      }
      statusRequests.push(_url);
      await pendingStatus;
      return {
        ok: statusCode === 200,
        status: statusCode,
        json: async () => status,
      };
    },
  });
  runInContext(script, context);
  return {
    events,
    downloads,
    revoked,
    saved,
    order,
    elements,
    copied,
    statusRequests,
    scrolled,
    click(selector: string) {
      return handlers.get(`${selector}:click`)?.();
    },
    setStatus(value: unknown, code = 200) {
      status = value;
      statusCode = code;
    },
    holdStatus() {
      pendingStatus = new Promise<void>((resolve) => {
        releaseStatus = resolve;
      });
    },
    releaseStatus() {
      pendingStatus = undefined;
      releaseStatus?.();
    },
    async generate() {
      await handlers.get("data-go:click")!();
      await new Promise((resolve) => setImmediate(resolve));
    },
    async poll(value: unknown, code = 200) {
      status = value;
      statusCode = code;
      await polls.at(-1)?.();
    },
    reopen() {
      handlers.get("data-regen:click")!();
    },
    restorePage() {
      handlers.get("window:pageshow")?.();
    },
  };
}

test("token issuance is measured after persistence and display, including a name warning", async () => {
  for (const response of [
    issued,
    { ...issued, name_error: "name unavailable" },
  ]) {
    const p = page({ response });
    await p.generate();
    assert.equal(p.saved.get("aiscast.token"), JSON.stringify(issued));
    assert.equal(p.elements.get("[data-out]").hidden, false);
    assert.deepEqual(p.events, [
      { name: "ais_token_issued", props: { operation: "initial" } },
    ]);
    assert.deepEqual(
      p.order.filter((x) => ["save", "display", "event"].includes(x)),
      ["save", "display", "event"],
    );
  }
});

test("cached restore and reopening do not issue tokens; a new response is a reissue", async () => {
  const p = page({ cache: JSON.stringify(issued) });
  assert.deepEqual(p.events, []);
  p.reopen();
  assert.deepEqual(p.events, []);
  await p.generate();
  assert.deepEqual(p.events, [
    { name: "ais_token_issued", props: { operation: "reissue" } },
  ]);
});

test("expired or malformed cached tokens do not break creation or count as reissues", async () => {
  for (const cache of [
    "not-json",
    JSON.stringify({ token, claims: { ...claims, exp: 1 } }),
    JSON.stringify({ token: "", claims }),
    JSON.stringify({ token, claims: { sub: 2 } }),
  ]) {
    const p = page({ cache });
    await p.generate();
    assert.deepEqual(p.events, [
      { name: "ais_token_issued", props: { operation: "initial" } },
    ]);
  }
});

test("failed and malformed responses never issue an event", async () => {
  for (const options of [
    { httpError: true },
    { networkError: true },
    { storageError: true },
    ...[
      null,
      {},
      { token: "", claims },
      { token: "garbage", claims },
      { token: "ak1.a.b", claims },
      { token, claims: { ...claims, sub: "ed25519:x" } },
      { token, claims: { ...claims, sub: `ed25519:${"B".repeat(43)}` } },
      {
        token,
        claims: { ...claims, exp: Math.floor(Date.now() / 1000) + 3600 },
      },
      { token, claims: null },
      { token, claims: { sub: 2 } },
      { token, claims: { ...claims, exp: 1 } },
      { token, claims: { ...claims, exp: "never" } },
    ].map((response) => ({ response })),
  ]) {
    const p = page(options);
    await p.generate();
    assert.deepEqual(p.events, []);
    assert.equal(p.elements.get("[data-out]").hidden, true);
  }
});

test("receiving is observed once, never for failed, missing, stale or invalid status", async () => {
  const p = page();
  await p.generate();
  for (const [age, code] of [
    [0, 500],
    [0, 404],
    [300, 200],
    [-1, 200],
    ["1", 200],
    [null, 200],
    [NaN, 200],
    [Infinity, 200],
  ])
    await p.poll({ station: { last_age_s: age } }, code as number);
  assert.equal(p.events.length, 1);
  await p.poll({ station: { last_age_s: 299 } });
  await p.poll({ station: { last_age_s: 1 } });
  await p.poll({ station: { last_age_s: 0 } });
  assert.deepEqual(p.events, [
    { name: "ais_token_issued", props: { operation: "initial" } },
    { name: "ais_station_receiving_observed", props: {} },
  ]);
});

test("blocked analytics cannot break a saved displayed token", async () => {
  const p = page({ analyticsError: true });
  await p.generate();
  assert.equal(p.elements.get("[data-out]").hidden, false);
  assert.equal(p.saved.get("aiscast.token"), JSON.stringify(issued));
  assert.equal(p.elements.get("[data-status]").textContent, "");
});

test("restored and regenerated tokens have a downloadable config without retaining the old URL", async () => {
  const p = page({ cache: JSON.stringify(issued) });
  const firstUrl = p.elements.get("[data-config-download]").href;
  const firstConfig = p.downloads.get(firstUrl)!;
  assert.equal(firstConfig.type, "application/json");
  assert.equal(await firstConfig.text(), aiscatcherConfig(token));
  await p.generate();
  const nextUrl = p.elements.get("[data-config-download]").href;
  assert.notEqual(nextUrl, firstUrl);
  assert.deepEqual(p.revoked, [firstUrl]);
  assert.equal(await p.downloads.get(nextUrl)!.text(), aiscatcherConfig(token));
});

test("GUI copies the complete MQTT URL for restored and regenerated tokens", async () => {
  const renewedToken = `${token.slice(0, -86)}${"B".repeat(86)}`;
  const p = page({
    cache: JSON.stringify(issued),
    response: { token: renewedToken, claims },
  });
  const expected = `wssmqtt://x:${token}@ais.openwaters.io:443/v1/stream`;
  assert.equal(p.elements.get("[data-mqtt-url]").value, expected);
  await p.click("data-copy-mqtt");
  assert.deepEqual(p.copied, [expected]);
  assert.equal(p.elements.get("[data-copy-mqtt-label]").textContent, "Copied");
  await p.generate();
  await p.click("data-copy-mqtt");
  assert.deepEqual(p.copied, [
    expected,
    `wssmqtt://x:${renewedToken}@ais.openwaters.io:443/v1/stream`,
  ]);
});

test("clipboard failure selects the MQTT URL for manual copying", async () => {
  const p = page({ cache: JSON.stringify(issued), clipboardError: true });
  await p.click("data-copy-mqtt");
  assert.equal(p.elements.get("[data-mqtt-url]").selected, true);
  assert.match(
    p.elements.get("[data-copy-mqtt-label]").textContent,
    /copy manually/i,
  );
});

test("Check now refreshes reception for the current station without reissuing a token", async () => {
  const p = page();
  await p.generate();
  assert.equal(p.elements.get("[data-rx-help]").hidden, false);
  p.setStatus({ station: { last_age_s: 0 } });
  await p.click("data-rx-check");
  assert.equal(
    p.statusRequests.at(-1),
    `https://ais.test/v1/stations/station:${claims.sub}`,
  );
  assert.equal(
    p.elements.get("[data-rx]").textContent,
    "Receiving data sent with this token",
  );
  assert.equal(p.elements.get("[data-rx-help]").hidden, true);
  assert.equal(
    p.events.filter((e: any) => e.name === "ais_token_issued").length,
    1,
  );
});

test("Check now prevents overlapping checks and recovers after a status error", async () => {
  const p = page();
  await p.generate();
  const count = p.statusRequests.length;
  p.holdStatus();
  const check = p.click("data-rx-check");
  assert.equal(p.elements.get("[data-rx-check]").disabled, false);
  assert.equal(p.elements.get("[data-rx-check]").ariaDisabled, "true");
  await p.click("data-rx-check");
  assert.equal(p.statusRequests.length, count + 1);
  p.setStatus({}, 503);
  p.releaseStatus();
  await check;
  assert.equal(p.elements.get("[data-rx-check]").disabled, false);
  assert.equal(p.elements.get("[data-rx-check]").ariaDisabled, "false");
  assert.equal(
    p.elements.get("[data-rx]").textContent,
    "Couldn't check station status",
  );
  assert.equal(p.elements.get("[data-rx-help]").hidden, true);
  p.setStatus({}, 404);
  await p.click("data-rx-check");
  assert.equal(p.elements.get("[data-rx-help]").hidden, false);
});

test("the GUI setup link scrolls to the instructions after issuance or restore", async () => {
  const fresh = page({ hash: "#ais-catcher" });
  assert.deepEqual(fresh.scrolled, []);
  await fresh.generate();
  assert.deepEqual(fresh.scrolled, ["data-receiver-setup"]);
  const restored = page({
    hash: "#ais-catcher",
    cache: JSON.stringify(issued),
  });
  assert.deepEqual(restored.scrolled, ["data-receiver-setup"]);
  const ordinary = page({ cache: JSON.stringify(issued) });
  assert.deepEqual(ordinary.scrolled, []);
});

test("a rejected station name keeps the warning visible on the GUI setup link", async () => {
  const p = page({
    hash: "#ais-catcher",
    response: { ...issued, name_error: "name unavailable" },
  });
  await p.generate();
  assert.equal(p.elements.get("[data-form]").hidden, false);
  assert.match(p.elements.get("[data-status]").textContent, /name unavailable/);
  assert.deepEqual(p.scrolled, []);
});

test("reopening a bound token makes its UDP setting visible", async () => {
  const p = page({ cache: JSON.stringify(issued) });
  p.elements.get("[data-bind]").checked = true;
  p.reopen();
  assert.equal(p.elements.get("[data-udp-settings]").open, true);
  p.elements.get("[data-udp-settings]").open = false;
  p.restorePage();
  assert.equal(p.elements.get("[data-udp-settings]").open, true);
});

test("reception hints distinguish stale or missing data from invalid status", async () => {
  const p = page();
  await p.generate();
  for (const [age, hidden] of [
    [300, false],
    [299, true],
    [-1, true],
    ["0", true],
    [NaN, true],
  ] as const) {
    await p.poll({ station: { last_age_s: age } });
    assert.equal(p.elements.get("[data-rx-help]").hidden, hidden);
  }
});

test("the reception check links to the public station without credentials", async () => {
  const p = page();
  await p.generate();
  assert.equal(
    p.elements.get("[data-sub]").textContent,
    `station:${claims.sub}`,
  );
  assert.equal(
    p.elements.get("[data-check-station]").href,
    `/ais/stations/station:${claims.sub}?setup=1`,
  );
});
