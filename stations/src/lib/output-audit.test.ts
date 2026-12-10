import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Reads the build output, so vitest.config.ts skips it until `npm run build`
// has run. On openwaters.io this Worker owns only /tides/en/*, /currents/en/*
// and /tides/_app/*; a URL outside them reaches the website's Worker instead.

const OUT = '.output/public'

/**
 * Files at the top of the output that are not served at a URL of their own:
 * Cloudflare reads `_redirects` and `_headers` from the assets directory as
 * configuration.
 */
const ASSET_CONFIG = ['_headers', '_redirects']

/**
 * Files the build still writes at the top level. Task 6 moves the sitemaps
 * under the language folders and the station index under /tides/_app/; delete
 * this list there.
 */
const MOVED_IN_TASK_6 = [
  'sitemap-currents.xml',
  'sitemap-static.xml',
  'sitemap-tides.xml',
  'sitemap.xml',
  'stations.json',
]

/**
 * Links to slackwater.xyz pages this package does not serve. The first four
 * are the ones Task 1 left (see links-audit.test.ts); the rest are the
 * slackwater.xyz footer and the root `describedby` link, which links-audit's
 * page bodies do not include. Task 5 replaces the footer and rewrites these
 * links; delete this list there, with the one in links-audit.test.ts.
 */
const REPLACED_IN_TASK_5 = new Set([
  '/',
  '/accuracy/',
  '/learn/slack-water/',
  '/stations/',
  '/about/',
  '/alternatives/tide-guide/',
  '/alternatives/tides-near-me/',
  '/boating/',
  '/compare/best-tide-and-current-apps-iphone/',
  '/compare/slackwater-vs-actual-currents/',
  '/compare/slackwater-vs-ayetides/',
  '/compare/slackwater-vs-tide-alert/',
  '/contact/',
  '/kayak/',
  '/king-tides/',
  '/learn/tides/',
  '/llms.txt',
  '/opencpn/',
  '/pricing/',
  '/privacy/',
  '/support/',
  '/support/#help',
  '/tide-pools/',
])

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
  it('emits nothing outside the three prefixes', () => {
    const top = readdirSync(OUT).sort()
    expect(top.filter((name) => !ASSET_CONFIG.includes(name) && !MOVED_IN_TASK_6.includes(name))).toEqual([
      'currents',
      'tides',
    ])
    expect(readdirSync(`${OUT}/currents`)).toEqual(['en'])
    expect(readdirSync(`${OUT}/tides`).sort()).toEqual(['_app', 'en'])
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
      for (const ref of refs.filter((r) => !REPLACED_IN_TASK_5.has(r))) {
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
})
