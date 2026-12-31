/// <reference types="vite/client" />

/**
 * The build clock: one ISO timestamp, injected by `define` in both
 * vite.config.ts (server + client bundles) and vitest.config.ts.
 */
declare const __BUILD_NOW__: string
/** Public paths of the place and browse pages, injected by vite.config.ts. */
declare const __ANALYTICS_PAGES__: string[]
/** Full prerender allowlist for the Worker only. */
declare const __PUBLIC_PAGE_PATHS__: string[]

/**
 * The installed `@slackwater/database` version, from both configs' `define`.
 * Not imported: its package.json shares a chunk with the station decoder.
 */
declare const __DATABASE_VERSION__: string

// Nitro's preset entry has no declaration; the alias is resolved in vite.config.ts.
declare module '#cloudflare-handler' {
  const handler: { fetch(request: Request, env: unknown, context: unknown): Promise<Response> }
  export default handler
}
