import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LANGS } from './site'
import { buildSitemaps, sitemapIndex } from './sitemap'
import { BATCH, BUILT_SITEMAPS, changedUrls, HOST, INDEXNOW_KEY, payloads, SITEMAPS, sitemapUrls, stationSitemaps } from './indexnow'

describe('changedUrls', () => {
  const live = ['https://openwaters.io/tides/en/a/', 'https://openwaters.io/tides/en/b/']

  it('lists the URLs the build adds and the ones it removes, sorted', () => {
    const built = ['https://openwaters.io/tides/en/c/', 'https://openwaters.io/tides/en/a/']
    expect(changedUrls(live, built)).toEqual(['https://openwaters.io/tides/en/b/', 'https://openwaters.io/tides/en/c/'])
  })

  it('lists nothing when the build serves the same URLs', () => {
    expect(changedUrls(live, [...live].reverse())).toEqual([])
  })

  it('lists a repeated URL once', () => {
    const added = 'https://openwaters.io/tides/en/c/'
    expect(changedUrls([...live, live[1]], [live[0], added, added])).toEqual([live[1], added])
  })
})

// The deploy runs the tool in plain Node, which loads src/lib/*.ts only with
// `.ts` import paths and erasable syntax. Vite and tsc accept more, so an edit
// that breaks this would otherwise pass every check and stop the submissions.
describe('tools/indexnow.mjs', () => {
  it('runs in plain Node the way deploy:cloudflare runs it', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'indexnow-')), 'urls.txt')
    writeFileSync(file, 'https://openwaters.io/tides/en/a/\r\n\n')
    const stdout = execFileSync(process.execPath, ['--experimental-strip-types', 'tools/indexnow.mjs', 'submit', file, '--dry-run'], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      encoding: 'utf8',
    })
    expect(stdout).toBe('https://openwaters.io/tides/en/a/\n')
  })
})

describe('BUILT_SITEMAPS', () => {
  it('names the build output file served at each live sitemap', () => {
    expect(BUILT_SITEMAPS).toEqual(LANGS.flatMap(lang => ['tides', 'currents'].map(kind => `.output/public/${kind}/${lang}/sitemap.xml`)))
    expect(SITEMAPS.map((url) => new URL(url).pathname)).toEqual(BUILT_SITEMAPS.map((p) => p.slice('.output/public'.length)))
    // vite.config.ts writes each buildSitemaps file to public/, which the build copies to .output/public.
    expect(LANGS.flatMap(lang => Object.keys(buildSitemaps(lang, [], [], () => ''))).map((name) => `.output/public/${name}`)).toEqual(BUILT_SITEMAPS)
  })
})

describe('payloads', () => {
  it('names the host, the key and where the key file is served', () => {
    const [body] = payloads(['https://openwaters.io/tides/en/a/'])
    expect(body).toEqual({
      host: 'openwaters.io',
      key: INDEXNOW_KEY,
      keyLocation: `https://openwaters.io/${INDEXNOW_KEY}.txt`,
      urlList: ['https://openwaters.io/tides/en/a/'],
    })
    expect(HOST).toBe('openwaters.io')
    expect(INDEXNOW_KEY).toMatch(/^[0-9a-f]{32}$/)
  })

  it('splits at the protocol limit of 10,000', () => {
    const urls = Array.from({ length: BATCH * 2 + 1 }, (_, i) => `https://openwaters.io/tides/en/${i}/`)
    const bodies = payloads(urls)
    expect(BATCH).toBe(10_000)
    expect(bodies.map((b) => b.urlList.length)).toEqual([BATCH, BATCH, 1])
  })

  it('makes no request for no URLs', () => {
    expect(payloads([])).toEqual([])
  })
})

describe('sitemapUrls', () => {
  const sitemap = 'https://openwaters.io/tides/en/sitemap.xml'
  const urlset = (urls: string) => `<?xml version="1.0"?>\n<urlset>\n${urls}</urlset>\n`

  it('lists the <loc> of every <url>, unescaping ampersands', () => {
    const xml = urlset(`<url><loc>https://openwaters.io/tides/en/a/</loc><lastmod>2026-12-12</lastmod></url>
<url><loc> https://openwaters.io/tides/en/b/?x=1&amp;y=2 </loc></url>\n`)
    expect(sitemapUrls(xml, sitemap)).toEqual(['https://openwaters.io/tides/en/a/', 'https://openwaters.io/tides/en/b/?x=1&y=2'])
  })

  it('reads the sitemap the build writes', () => {
    const [xml] = Object.values(buildSitemaps('en', [], ['/tides/', '/tides/us/'], () => '2026-12-14'))
    expect(sitemapUrls(xml, sitemap)).toEqual(['https://openwaters.io/tides/en/', 'https://openwaters.io/tides/en/us/'])
  })

  // Read leniently, each of these would make thousands of stations look added or removed.
  it.each([
    ['an error page', '<!doctype html><title>Not found</title>', /not a whole sitemap/],
    ['a cut-off response', '<urlset>\n<url><loc>https://openwaters.io/tides/en/a/</loc></url>\n<url><lo', /not a whole sitemap/],
    ['an empty urlset', urlset(''), /no URLs/],
    ['a <url> without a <loc>', urlset('<url><lastmod>2026-12-14</lastmod></url>'), /not a page/],
    ['an empty <loc>', urlset('<url><loc> </loc></url>'), /not a page/],
    ['a <loc> with a line break', urlset('<url><loc>https://openwaters.io/tides/en/a/\nb/</loc></url>'), /not a page/],
    ['the currents sitemap', urlset('<url><loc>https://openwaters.io/currents/en/a/</loc></url>'), /not a page under https:\/\/openwaters.io\/tides\/en\//],
  ])('refuses %s', (_, xml, error) => {
    expect(() => sitemapUrls(xml, sitemap)).toThrow(error)
  })
})

it('reads only complete station sitemap pairs from the live index', () => {
  const files = ['tides/en/sitemap.xml', 'currents/en/sitemap.xml', 'tides/fr/sitemap.xml', 'currents/fr/sitemap.xml']
  expect(stationSitemaps(sitemapIndex(files))).toEqual(files.map(file => 'https://openwaters.io/' + file))
  expect(() => stationSitemaps(sitemapIndex(files.slice(0, -1)))).toThrow('Missing sitemap')
  expect(() => stationSitemaps('<html>')).toThrow('Incomplete')
  expect(() => stationSitemaps(sitemapIndex([...files, 'ais/sitemap.xml']))).toThrow('Unexpected')
})
