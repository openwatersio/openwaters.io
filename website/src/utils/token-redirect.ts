export const ACCOUNT_TOKENS_URL = "https://openwaters.io/account/ais/tokens";

/**
 * Sends /ais/token to the account's API tokens page. Other projects and published
 * packages link to it, so the address has to keep working.
 *
 * This runs in the Worker rather than as a static redirect because Cloudflare copies
 * the query string onto a static redirect's target, and old links can carry `?key=`.
 * The account answers only on openwaters.io, so the target is absolute.
 */
export function tokenRedirect(request: Request): Response | null {
  const { pathname } = new URL(request.url);
  if (pathname !== "/ais/token" && pathname !== "/ais/token/") return null;
  return new Response(null, {
    status: 302,
    headers: { location: ACCOUNT_TOKENS_URL, "cache-control": "no-store" },
  });
}
