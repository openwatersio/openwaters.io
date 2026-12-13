// Submits every URL in the station sitemaps to IndexNow, once:
//
//   node tools/indexnow.mjs all [--dry-run]
//
// The sitemaps are read from the live site, so run it after a deploy. It is a
// backfill, not for every deploy: repeating it daily is what IndexNow answers
// with a 429. --dry-run prints the URL count and posts nothing.
import { ENDPOINT, payloads, SITEMAPS, sitemapUrls } from '../src/lib/indexnow.ts'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
if (args.find((a) => !a.startsWith('--')) !== 'all') {
  console.error('usage: node tools/indexnow.mjs all [--dry-run]')
  process.exit(2)
}

async function fetchText(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return response.text()
}

const urls = new Set()
for (const sitemap of SITEMAPS) for (const url of sitemapUrls(await fetchText(sitemap))) urls.add(url)
const list = [...urls].sort()
console.log(`${list.length} URLs in the station sitemaps`)
if (list.length === 0) throw new Error('indexnow: the sitemaps have no URLs')
if (dryRun) process.exit(0)

for (const body of payloads(list)) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  // 200 is accepted and 202 is accepted pending key validation, which is the
  // answer until an engine has fetched the key file once. Neither means indexed.
  console.log(`IndexNow: HTTP ${response.status} for ${body.urlList.length} URLs`)
  if (response.status !== 200 && response.status !== 202) {
    console.log(await response.text())
    process.exit(1)
  }
}
