import { handle } from "@astrojs/cloudflare/handler";

import { analyticsPages } from "./utils/analytics-pages.ts";
import { proxyAnalytics } from "./utils/analytics-proxy.ts";
import { serve } from "./utils/negotiate.ts";
import { serveShareCard } from "./utils/serve-share-card.ts";

declare const Response: typeof import("@cloudflare/workers-types").Response;
declare const HTMLRewriter: typeof import("@cloudflare/workers-types").HTMLRewriter;

type Env = Parameters<typeof handle>[1] & {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  OG: Parameters<typeof serveShareCard>[2];
};

// Every page is served as HTML or Markdown depending on Accept (acceptmarkdown.com).
// wrangler.jsonc's run_worker_first routes page requests here instead of straight to
// the asset store, so the negotiation runs for prerendered pages too.
export default {
  async fetch(request: Request, env: Env, ctx: Parameters<typeof handle>[2]) {
    const analytics = proxyAnalytics(request, analyticsPages);
    if (analytics) return analytics;

    const url = new URL(request.url);
    if (url.pathname === "/share-card")
      return serveShareCard(request, url, env.OG);
    const response = await serve(
      request,
      (req) => handle(req, env, ctx),
      (req) => env.ASSETS.fetch(req),
    );
    if (!response.headers.get("content-type")?.includes("text/html")) {
      return response;
    }
    // Prerendered metadata uses the canonical site; previews need their own renderer.
    return new HTMLRewriter()
      .on('meta[property="og:image"], meta[name="twitter:image"]', {
        element(element) {
          const image = element.getAttribute("content");
          if (image?.startsWith("https://openwaters.io/share-card?")) {
            const card = new URL(image);
            element.setAttribute(
              "content",
              `${url.origin}${card.pathname}${card.search}`,
            );
          }
        },
      })
      .transform(
        new Response(response.body, {
          status: response.status,
          headers: [...response.headers],
        }),
      );
  },
};
