import { handleMcp } from "./http.ts";
import { createServer, VERSION } from "./server.ts";

export default {
  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    if (path === "/sky/mcp") return handleMcp(request, () => createServer());
    if (path === "/health")
      return Response.json({ status: "ok", version: VERSION });
    return Response.json({ error: "Not found" }, { status: 404 });
  },
};
