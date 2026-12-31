import { test } from "node:test";
import assert from "node:assert/strict";
import gateway from "../../gateway/src/index.ts";

test("the gateway sends /sky/mcp, and nothing beside it, to this worker", async () => {
  const sent: string[] = [];
  const env = {
    SKY_MCP: {
      fetch: async (request: Request) => {
        sent.push(new URL(request.url).pathname);
        return new Response();
      },
    },
  };
  const get = (path: string) =>
    gateway.fetch(
      new Request(`https://api.openwaters.io${path}`) as never,
      env as never,
    );
  assert.equal((await get("/sky/mcp")).status, 200);
  assert.equal((await get("/sky/mcp/")).status, 200);
  assert.equal((await get("/sky/mcpx")).status, 404);
  assert.deepEqual(sent, ["/sky/mcp", "/sky/mcp/"]);
});
