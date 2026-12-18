import assert from "node:assert/strict";
import { test } from "node:test";
import { ACCOUNT_TOKENS_URL, tokenRedirect } from "./token-redirect.ts";

test("/ais/token goes to the account without its query string", () => {
  for (const address of [
    "https://openwaters.io/ais/token",
    "https://openwaters.io/ais/token/",
    "https://openwaters.io/ais/token/?key=SECRET&utm_source=github",
    "https://preview.example.workers.dev/ais/token/",
  ]) {
    const response = tokenRedirect(new Request(address));
    assert.equal(response?.status, 302, address);
    assert.equal(response.headers.get("location"), ACCOUNT_TOKENS_URL);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});

test("other addresses are left alone", () => {
  for (const path of ["/ais/", "/ais/tokens/", "/ais/token/x", "/"]) {
    assert.equal(
      tokenRedirect(new Request(`https://openwaters.io${path}`)),
      null,
      path,
    );
  }
});
