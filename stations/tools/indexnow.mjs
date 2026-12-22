// Tells IndexNow about station pages:
//
//   node tools/indexnow.mjs changed <file>              before a deploy
//   node tools/indexnow.mjs submit <file> [--dry-run]   after it
//   node tools/indexnow.mjs all [--dry-run]             once, by hand
//
// `changed` compares the live sitemaps with the ones this build wrote under
// .output/public and writes the station URLs added or removed, one per line.
// `submit` posts that file's URLs. `npm run deploy:cloudflare` runs the two
// around `wrangler deploy`, so each deploy submits only what it added or
// removed. Nightly rebuilds change dates, not URLs, and submit nothing.
//
// `all` submits every URL in the live sitemaps. It is a backfill, not for every
// deploy: repeating it daily is what IndexNow answers with a 429.
//
// --dry-run posts nothing: `submit` prints the URLs and `all` their count.
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { BUILT_SITEMAPS, changedUrls, ENDPOINT, payloads, SITEMAPS, sitemapUrls, stationSitemaps } from '../src/lib/indexnow.ts'
import { INDEXABLE, ORIGIN } from '../src/lib/site.ts'

const args = process.argv.slice(2)
const flags = args.filter((a) => a.startsWith('--'))
const dryRun = flags.includes('--dry-run')
const [command, file, ...extra] = args.filter((a) => !a.startsWith('--'))
const usage = () => {
  console.error('usage: node tools/indexnow.mjs changed <file> | submit <file> [--dry-run] | all [--dry-run]')
  process.exit(2)
}
if (extra.length > 0 || flags.some((f) => f !== '--dry-run') || (dryRun && command === 'changed')) usage()

async function fetchText(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.text()
}

const liveUrls = async (sitemap) => {
  try {
    return sitemapUrls(await fetchText(sitemap), sitemap)
  } catch (error) {
    throw new Error(`indexnow: ${sitemap}: ${error.message}`)
  }
}

async function submit(list) {
  if (dryRun) {
    for (const url of list) console.log(url)
    return
  }
  const bodies = payloads(list)
  for (const [i, body] of bodies.entries()) {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    }).catch((error) => ({ status: error.message, text: async () => '' }))
    // 200 is accepted and 202 is accepted pending key validation, which is the
    // answer until an engine has fetched the key file once. Neither means indexed.
    console.log(`IndexNow: HTTP ${response.status} for ${body.urlList.length} URLs`)
    if (response.status !== 200 && response.status !== 202) {
      console.log(await response.text().catch(() => ''))
      // The next deploy compares against sitemaps that already have these
      // changes, so these URLs are only ever listed here.
      const unsent = bodies.slice(i).flatMap((b) => b.urlList)
      console.log(`IndexNow: not submitted; save these ${unsent.length} URLs to a file and run \`node tools/indexnow.mjs submit <file>\`:`)
      for (const url of unsent) console.log(url)
      // exitCode, not exit(): exit() can drop log lines still queued on a pipe.
      process.exitCode = 1
      return
    }
  }
}

if (command === 'changed' && file) {
  // Removed first, so a failed comparison leaves no file for `submit` to post.
  rmSync(file, { force: true })
  let changed = []
  if (INDEXABLE) {
    const live = []
    const built = []
    const index = await fetch(ORIGIN + '/sitemap-index.xml', { signal: AbortSignal.timeout(30_000) })
    // The English-only deployment predates the index. Its two sitemaps must both validate.
    if (!index.ok && index.status !== 404) throw Error('indexnow: sitemap index HTTP ' + index.status)
    const previous = index.status === 404
      ? ['tides', 'currents'].map(kind => `${ORIGIN}/${kind}/en/sitemap.xml`)
      : stationSitemaps(await index.text())
    for (const sitemap of previous) live.push(...(await liveUrls(sitemap)))
    for (const [i, sitemap] of SITEMAPS.entries()) {
      try {
        built.push(...sitemapUrls(readFileSync(BUILT_SITEMAPS[i], 'utf8'), sitemap))
      } catch (error) {
        throw new Error(`indexnow: ${BUILT_SITEMAPS[i]}: ${error.message}`)
      }
    }
    changed = changedUrls(live, built)
  } else {
    console.log('IndexNow: INDEXABLE is false, so the pages answer noindex; nothing to submit')
  }
  writeFileSync(`${file}.tmp`, changed.map((url) => `${url}\n`).join(''))
  renameSync(`${file}.tmp`, file)
  console.log(`IndexNow: ${changed.length} station URLs added or removed since the live sitemaps`)
  for (const url of changed) console.log(url)
} else if (command === 'submit' && file) {
  if (!existsSync(file)) {
    console.log(`IndexNow: no ${file}, so the comparison failed; nothing to submit`)
    process.exit(1)
  }
  const list = readFileSync(file, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean)
  if (list.length === 0) console.log('IndexNow: no station URLs changed; nothing to submit')
  else await submit(list)
} else if (command === 'all' && !file) {
  const urls = new Set()
  for (const sitemap of SITEMAPS) for (const url of await liveUrls(sitemap)) urls.add(url)
  const list = [...urls].sort()
  console.log(`${list.length} URLs in the station sitemaps`)
  if (!dryRun) await submit(list)
} else {
  usage()
}
