import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { TOKEN_KEY, onTokenChange, readToken } from "./aiscast-token.ts";

const saved = new Map<string, string>();
const listeners = new Map<string, (event?: { key: string | null }) => void>();
const original = new Map<string, PropertyDescriptor | undefined>();
const issued = { token: "test-token", claims: { sub: "ed25519:test", exp: 0 } };

beforeEach(() => {
  saved.clear();
  listeners.clear();
  for (const name of ["localStorage", "addEventListener", "document"])
    original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  for (const [name, value] of Object.entries({
    localStorage: { getItem: (key: string) => saved.get(key) ?? null },
    addEventListener: (type: string, listener: () => void) =>
      listeners.set(type, listener),
    document: { hidden: false },
  }))
    Object.defineProperty(globalThis, name, { configurable: true, value });
});
afterEach(() => {
  for (const [name, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

test("missing, malformed, expired, and unavailable stored tokens leave commands unfilled", () => {
  assert.equal(readToken(), null);
  for (const value of [
    "bad JSON",
    "null",
    "{}",
    JSON.stringify({ token: "", claims: issued.claims }),
    JSON.stringify({ token: "test" }),
    JSON.stringify({ ...issued, claims: { ...issued.claims, exp: 1 } }),
  ]) {
    saved.set(TOKEN_KEY, value);
    assert.equal(readToken(), null, value);
  }
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw Error("storage unavailable");
    },
  });
  assert.equal(readToken(), null);
});

test("commands refresh when a token changes in another tab or the reader returns", () => {
  const tokens: (string | null)[] = [];
  onTokenChange((token) => tokens.push(token));
  saved.set(TOKEN_KEY, JSON.stringify(issued));
  listeners.get("storage")!({ key: "unrelated" });
  assert.deepEqual(tokens, [null]);
  listeners.get("storage")!({ key: TOKEN_KEY });
  assert.deepEqual(tokens, [null, issued.token]);
  saved.delete(TOKEN_KEY);
  listeners.get("storage")!({ key: null });
  listeners.get("visibilitychange")!();
  assert.deepEqual(tokens, [null, issued.token, null, null]);
});
