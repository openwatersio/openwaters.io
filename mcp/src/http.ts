import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const MAX_BODY_BYTES = 16 * 1024;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id",
};

const refuse = (status: number, error: string, headers = {}) =>
  Response.json({ error }, { status, headers: { ...cors, ...headers } });

/** The body as text, or undefined once it passes the limit. */
async function readBody(request: Request): Promise<string | undefined> {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return;
  if (!request.body) return "";
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for await (const chunk of request.body) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

/**
 * Stateless Streamable HTTP: each POST gets its own server and one JSON
 * response, so any Worker instance can answer any request.
 */
export async function handleMcp(
  request: Request,
  createServer: () => McpServer,
): Promise<Response> {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST")
    return refuse(405, "Use POST", { Allow: "POST, OPTIONS" });

  const body = await readBody(request);
  if (body === undefined) return refuse(413, "Request body exceeds 16 KiB");
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    return refuse(400, "Invalid JSON");
  }
  if (Array.isArray(parsedBody))
    return refuse(400, "Send one JSON-RPC message per request");

  const server = createServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request, { parsedBody });
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(cors)) headers.set(name, value);
    // Read before the server closes, which would end the stream.
    const bytes = await response.arrayBuffer();
    return new Response(bytes.byteLength ? bytes : null, {
      status: response.status,
      headers,
    });
  } finally {
    await server.close();
  }
}
