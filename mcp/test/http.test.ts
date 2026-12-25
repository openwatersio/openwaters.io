import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.ts";

const URL_ = "https://api.openwaters.io/sky/mcp";
const headers = {
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
};
const rpc = (method: string, params: object = {}) =>
  JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
const post = (body: BodyInit, init: RequestInit = {}) =>
  worker.fetch(new Request(URL_, { method: "POST", headers, body, ...init }));

test("a tool call needs no session and works from a browser", async () => {
  const response = await post(
    rpc("tools/call", {
      name: "get_moon",
      arguments: { time: "2026-12-24T08:32:10Z" },
    }),
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  assert.equal(response.headers.get("mcp-session-id"), null);
  const { result } = (await response.json()) as {
    result: { structuredContent: { distance_km: number } };
  };
  assert.equal(result.structuredContent.distance_km, 356641);
});

test("a browser preflight is allowed", async () => {
  const response = await worker.fetch(new Request(URL_, { method: "OPTIONS" }));
  assert.equal(response.status, 204);
  assert.match(
    response.headers.get("access-control-allow-headers")!,
    /Mcp-Protocol-Version/i,
  );
});

test("only POST is served, since there is no stream to open", async () => {
  for (const method of ["GET", "DELETE"]) {
    const response = await worker.fetch(new Request(URL_, { method }));
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "POST, OPTIONS");
  }
});

test("a body over 16 KiB is refused with or without a length", async () => {
  const big = " ".repeat(16_385);
  assert.equal((await post(big)).status, 413);
  assert.equal(
    (await post("{}", { headers: { ...headers, "content-length": "20000" } }))
      .status,
    413,
  );
});

test("broken JSON and batches are refused", async () => {
  assert.equal((await post("{")).status, 400);
  assert.equal((await post("")).status, 400);
  assert.equal((await post(`[${rpc("tools/list")}]`)).status, 400);
});

test("other paths are not found, and health answers", async () => {
  const get = (path: string) =>
    worker.fetch(new Request(`https://api.openwaters.io${path}`));
  assert.equal((await get("/")).status, 404);
  assert.equal((await get("/mcp")).status, 404);
  assert.equal((await get("/health")).status, 200);
});
