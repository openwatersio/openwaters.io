// Compares every tide and current station, place and browse page on slackwater.xyz with its copy under
// a base URL: node tools/parity.mjs <base-url> [--sample N]
import { comparePages, parityPaths } from '../src/lib/parity.ts'
import { localPath } from '../src/lib/site.ts'

const OLD = 'https://slackwater.xyz'
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const CONCURRENCY = 4

const args = process.argv.slice(2)
const base = args.find((a) => /^https?:/.test(a))?.replace(/\/$/, '')
const si = args.indexOf('--sample')
const sample = si >= 0 ? Number(args[si + 1]) : 0
if (!base || (si >= 0 && !(sample > 0))) {
  console.error('usage: node tools/parity.mjs <base-url> [--sample N]')
  process.exit(2)
}

async function get(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'manual' })
      if (res.status >= 500 || res.status === 429) { last = new Error(`${res.status}`); await new Promise((r) => setTimeout(r, 1000 * (i + 1))); continue }
      return { status: res.status, body: await res.text() }
    } catch (e) {
      last = e
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)))
    }
  }
  return { status: 0, body: '', error: String(last) }
}

async function sitemap(name) {
  const { status, body } = await get(`${OLD}/${name}`)
  if (status !== 200) throw new Error(`${name}: ${status}`)
  return [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
}

// Station pages from the tide and current sitemaps, place and browse pages from the static one.
let paths = parityPaths([
  ...(await sitemap('sitemap-tides.xml')),
  ...(await sitemap('sitemap-currents.xml')),
  ...(await sitemap('sitemap-static.xml')),
])
const total = paths.length
if (sample && sample < total) {
  const step = total / sample
  paths = Array.from({ length: sample }, (_, i) => paths[Math.floor(i * step)])
}

let differing = 0
let notOk = 0
let next = 0
let done = 0
async function worker() {
  while (next < paths.length) {
    const path = paths[next++]
    const lines = []
    let a = { status: 0 }
    let b = { status: 0 }
    try {
    ;[a, b] = await Promise.all([get(OLD + path), get(base + localPath('en', path))])
    if (a.status !== 200) lines.push(`slackwater.xyz answered ${a.status}${a.error ? ' ' + a.error : ''}`)
    if (b.status !== 200) lines.push(`${base} answered ${b.status}${b.error ? ' ' + b.error : ''}`)
    if (a.status === 200 && b.status === 200) lines.push(...comparePages(a.body, b.body))
    } catch (e) {
      lines.push(`threw: ${e}`)
    }
    if (a.status !== 200 || b.status !== 200) notOk++
    if (lines.length) {
      differing++
      console.log(path)
      for (const l of lines) console.log('  ' + l)
    }
    if (++done % 500 === 0) console.error(`${done}/${paths.length}`)
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker))
console.log(`${paths.length} pages checked${sample && sample < total ? ` (sample of ${total})` : ''}, ${differing} differing, ${notOk} not 200`)
process.exit(differing ? 1 : 0)
