import { describe, expect, it } from 'vitest'
import { BATCH, HOST, INDEXNOW_KEY, payloads, sitemapUrls } from './indexnow'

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
  it('lists the <loc> of every <url>, unescaping ampersands', () => {
    const xml = `<urlset><url><loc>https://openwaters.io/a/</loc><lastmod>2026-12-12</lastmod></url>
<url><loc> https://openwaters.io/b/?x=1&amp;y=2 </loc></url></urlset>`
    expect(sitemapUrls(xml)).toEqual(['https://openwaters.io/a/', 'https://openwaters.io/b/?x=1&y=2'])
  })
})
