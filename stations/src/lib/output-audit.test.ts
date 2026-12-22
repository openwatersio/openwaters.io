import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { mapStations } from './finder'
import type { StationIndex } from './station-index'
import { DEVELOPER_LINKS } from '#/components/StationIndex'

// Reads the build output, so vitest.config.ts skips it until `npm run build`
// has run. On openwaters.io this Worker owns only /tides/en/*, /currents/en/*
// and /tides/_app/*; a URL outside them reaches the website's Worker instead.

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
  it('emits nothing outside the three prefixes', () => {
    const top = readdirSync(OUT).sort()
    expect(top.filter((name) => !ASSET_CONFIG.includes(name))).toEqual([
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

  it('links every map pin and place result to a generated page', () => {
    const index: StationIndex = JSON.parse(readFileSync(`${OUT}/tides/_app/stations.json`, 'utf8'))
    const pins = mapStations(index, 'en')
    expect(pins.length).toBeGreaterThan(0)
    expect(pins).toHaveLength(index.stations.length)
    expect(new Set(pins.map(pin => pin.kind))).toEqual(new Set(['tide', 'current']))
    const paths = [...pins.map(pin => pin.path), ...Object.keys(index.directories)]
    expect(paths.filter(path => !existsSync(`${OUT}${path}index.html`))).toEqual([])
  })

  it('writes a sitemap per kind beside its pages and the station index under the app prefix', () => {
    expect(readFileSync(`${OUT}/tides/en/sitemap.xml`, 'utf8')).toContain('<loc>https://openwaters.io/tides/en/')
    expect(readFileSync(`${OUT}/currents/en/sitemap.xml`, 'utf8')).toContain('<loc>https://openwaters.io/currents/en/')
    const index = JSON.parse(readFileSync(`${OUT}/tides/_app/stations.json`, 'utf8'))
    expect(index.origin).toBe('https://openwaters.io')
    expect(index.directories['/currents/en/us/wa/']).toBe('Washington, United States')
    for (const source of ['GeoNames', 'Marine Regions', 'OpenStreetMap contributors']) {
      expect(index.directoryAttribution).toContain(source)
    }
  })

  it('serves static files without a robots header and keeps the immutable cache rule for built assets', () => {
    const headers = readFileSync(`${OUT}/_headers`, 'utf8')
    expect(headers).not.toMatch(/x-robots-tag/i)
    expect(headers).toContain('/tides/_app/assets/*\n  cache-control: public, max-age=31536000, immutable')
  })
})
