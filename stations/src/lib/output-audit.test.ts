import { LANGS, ORIGIN } from './site'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEVELOPER_LINKS } from '#/components/StationIndex'

// Reads the build output, so vitest.config.ts skips it until `npm run build`
// has run. On openwaters.io this Worker owns only /tides/en/*, /currents/en/*
// /tides/_app/* and /sitemap-index.xml; a URL outside them reaches the website's Worker instead.

const OUT = '.output/public'

/**
 * Files at the top of the output that are not served at a URL of their own:
 * Cloudflare reads `_redirects` (the canonical redirects) and `_headers` (the
 * immutable asset cache rule) from the assets directory as configuration.
 */
const ASSET_CONFIG = ['_headers', '_redirects']

/** Links from the kind index to the website's own pages: navigation, not files this Worker serves. */
const WEBSITE_LINKS: string[] = Object.values(DEVELOPER_LINKS).flatMap((links) => links.map((l) => l.href))

const ROOT_RELATIVE = /^\/(?!\/)/

/**
 * Every root-relative URL a page refers to: `href`, `src` and `srcset`
 * attributes, CSS `url()` values, and file paths in inline scripts, which is
 * where TanStack Start puts its asset manifest. Inline scripts also carry the
 * loader's data, whose database paths and route IDs are not URLs the browser
 * requests, so only strings ending in a file extension count there.
 */
export function rootRelativeRefs(html: string): string[] {
  const refs: string[] = []
  for (const m of html.matchAll(/\b(?:href|src)="([^"]*)"/g)) refs.push(m[1])
  for (const m of html.matchAll(/\bsrcset="([^"]*)"/g)) {
    for (const candidate of m[1].split(',')) refs.push(candidate.trim().split(/\s+/)[0])
  }
  for (const m of html.matchAll(/url\(\s*['"]?([^'")]*)['"]?\s*\)/g)) refs.push(m[1])
  for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
    for (const s of m[1].matchAll(/["'`](\/[^"'`\s]*\.[a-z0-9]{2,5})["'`]/gi)) refs.push(s[1])
  }
  return refs.map((ref) => ref.replace(/&amp;/g, '&')).filter((ref) => ROOT_RELATIVE.test(ref))
}

describe('rootRelativeRefs', () => {
  it('finds attributes, srcset candidates, CSS urls and manifest paths', () => {
    const html = [
      '<a href="/tides/en/">x</a><a href="https://openwaters.io/x/">y</a><a href="//cdn.example/z.js">z</a>',
      '<img srcset="/a.png 1x, /b.png 2x" src="/c.png">',
      '<style>.x{background:url("/d.woff2")}</style>',
      '<script>$R={preloads:["/assets/e.js"],path:"/tides/ca/bc/victoria/",id:"/tides/$lang/$"}</script>',
    ].join('')
    expect(rootRelativeRefs(html).sort()).toEqual(
      ['/a.png', '/assets/e.js', '/b.png', '/c.png', '/d.woff2', '/tides/en/'].sort(),
    )
  })
})

describe('build output', () => {
  it('emits only station files and the root sitemap index', () => {
    const xml = readFileSync(`${OUT}/sitemap-index.xml`, 'utf8')
    const files = LANGS.flatMap(lang => ['tides', 'currents'].map(kind => `/${kind}/${lang}/sitemap.xml`))
    expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1])).toEqual(
      ['/sitemap.xml', ...files].map(path => ORIGIN + path),
    )
    for (const file of files) expect(readFileSync(OUT + file, 'utf8')).toContain('<urlset ')
    const top = readdirSync(OUT).sort()
    expect(top.filter((name) => !ASSET_CONFIG.includes(name))).toEqual([
      'currents',
      'sitemap-index.xml',
      'tides',
    ])
    expect(readdirSync(`${OUT}/currents`).sort()).toEqual([...LANGS].sort())
    expect(readdirSync(`${OUT}/tides`).sort()).toEqual(['_app', ...LANGS].sort())
  })

  it('refers to nothing outside the three prefixes', () => {
    const pages = [
      'tides/en/ca/bc/victoria/index.html',
      'currents/en/ca/bc/dodd-narrows/index.html',
      'tides/en/index.html',
    ]
    for (const file of pages) {
      const html = readFileSync(`${OUT}/${file}`, 'utf8')
      const refs = rootRelativeRefs(html)
      // Scripts and styles at least, so a parser that finds nothing cannot pass.
      expect(refs.some((ref) => ref.startsWith('/tides/_app/') && ref.endsWith('.js'))).toBe(true)
      expect(refs.some((ref) => ref.startsWith('/tides/_app/') && ref.endsWith('.css'))).toBe(true)
      for (const ref of refs.filter((r) => !WEBSITE_LINKS.includes(r))) {
        expect(ref, file).toMatch(/^\/(tides\/(en|_app)|currents\/en)\//)
      }
      expect(html).toContain('<link rel="canonical" href="https://openwaters.io/')
    }
  })

  it('points og:image at the preview-image route under /tides/_app/', () => {
    const html = readFileSync(`${OUT}/tides/en/ca/bc/victoria/index.html`, 'utf8')
    expect(html).toMatch(
      /<meta property="og:image" content="https:\/\/openwaters\.io\/tides\/_app\/og\/tides\/victoria\.png\?v=[^"]+"/,
    )
  })

  it('writes a sitemap per kind beside its pages and the station index under the app prefix', () => {
    expect(readFileSync(`${OUT}/tides/en/sitemap.xml`, 'utf8')).toContain('<loc>https://openwaters.io/tides/en/')
    expect(readFileSync(`${OUT}/currents/en/sitemap.xml`, 'utf8')).toContain('<loc>https://openwaters.io/currents/en/')
    const index = JSON.parse(readFileSync(`${OUT}/tides/_app/stations.json`, 'utf8'))
    expect(index.origin).toBe('https://openwaters.io')
  })

  it('serves static files without a robots header and keeps the immutable cache rule for built assets', () => {
    const headers = readFileSync(`${OUT}/_headers`, 'utf8')
    expect(headers).not.toMatch(/x-robots-tag/i)
    expect(headers).toContain('/tides/_app/assets/*\n  cache-control: public, max-age=31536000, immutable')
  })
})
