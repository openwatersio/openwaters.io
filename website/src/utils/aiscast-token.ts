// The account page keeps the visitor's API token in localStorage, on this same
// origin. It is a token for reading: each receiver has a station token of its own.

export const TOKEN_KEY = "aiscast.token";

/** The literal that sample commands carry until a token replaces it. */
export const TOKEN_PLACEHOLDER = "<token>";

/**
 * The visitor's API token, or null if there isn't one, it has expired, or
 * localStorage is unavailable (Safari private mode throws rather than
 * returning null).
 */
export function readToken(): string | null {
  try {
    const { token, claims } = JSON.parse(localStorage.getItem(TOKEN_KEY)!) as {
      token?: unknown;
      claims?: { exp?: number };
    };
    if (typeof token !== "string" || !token || !claims) return null;
    // exp of 0 means no expiry, which is what a personal token gets.
    if (claims.exp && claims.exp * 1000 <= Date.now()) return null;
    return token;
  } catch {
    return null;
  }
}

/**
 * Calls back whenever the stored token might have changed: now, when another tab
 * writes it, and when this tab is looked at again. People create a token in another
 * tab and come back, so commands fill themselves in on return.
 */
export function onTokenChange(apply: (token: string | null) => void) {
  const run = () => apply(readToken());
  run();
  // The key is null when another tab clears all storage.
  addEventListener("storage", (e) => {
    if (e.key === TOKEN_KEY || e.key === null) run();
  });
  addEventListener("visibilitychange", () => {
    if (!document.hidden) run();
  });
}
