/** Differences between a slackwater.xyz page and its openwaters.io copy: content only, never header, footer, links or asset URLs. */
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function text(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (m, d, h, n) => (d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : (ENTITIES[n.toLowerCase()] ?? m)))
    .replace(/\s+/g, ' ')
    .trim()
}

function all(html: string, tag: string): string[] {
  return [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi'))].map((m) => text(m[1]))
}

/** A station table as ordered turn data: each row's instant and its value, or "slack" for a row with none. Layout, day headers, sun times and pill words are not compared. */
function turns(html: string): string[] {
  const out: string[] = []
  for (const row of html.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)) {
    const at = /<time\b[^>]*\bdatetime=["']([^"']+)["']/i.exec(row[0])
    if (!at) continue
    const value = /-?\d+\.\d+ (?:ft|kn)/.exec(text(row[0]))
    out.push(`${at[1]} ${value ? value[0] : 'slack'}`)
  }
  return out
}

/** The h1s match when equal, or when slackwater.xyz's place heading ("Washington, United States") begins with the name given here. */
function headingDiff(a: string[], b: string[]): string[] {
  const same = (x: string, y: string) => x === y || x.split(',')[0].trim() === y
  return listDiff('h1', a, b).filter((line) => {
    const m = /^h1 (\d+):/.exec(line)
    return !m || !same(a[+m[1] - 1], b[+m[1] - 1])
  })
}

function structuredTypes(html: string): string[] {
  const types: string[] = []
  let blocks = 0
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    blocks++
    try {
      const walk = (v: unknown): void => {
        if (Array.isArray(v)) v.forEach(walk)
        else if (v && typeof v === 'object') {
          const o = v as Record<string, unknown>
          if (typeof o['@type'] === 'string') types.push(o['@type'])
          else if (Array.isArray(o['@type'])) types.push(o['@type'].join('+'))
          Object.values(o).forEach(walk)
        }
      }
      walk(JSON.parse(m[1]))
    } catch {
      types.push('(unparseable)')
    }
  }
  return [`${blocks} block(s)`, ...types]
}

function listDiff(label: string, a: string[], b: string[]): string[] {
  const out: string[] = []
  if (a.length !== b.length) out.push(`${label}: ${a.length} on slackwater.xyz, ${b.length} here`)
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) out.push(`${label} ${i + 1}: "${a[i].slice(0, 200)}" vs "${b[i].slice(0, 200)}"`)
  }
  return out
}

/** One line per difference; empty when the pages match. */
export function comparePages(old: string, moved: string): string[] {
  const out: string[] = []
  for (const [label, html] of [['slackwater.xyz', old], ['here', moved]] as const) {
    const n = all(html, 'h1').length
    if (n !== 1) out.push(`page sanity: ${n} h1 elements on ${label}, expected exactly 1`)
  }
  out.push(...headingDiff(all(old, 'h1'), all(moved, 'h1')))
  out.push(...listDiff('turn', turns(old), turns(moved)))
  out.push(...listDiff('station facts', all(old, 'dl'), all(moved, 'dl')))
  const a = structuredTypes(old)
  const b = structuredTypes(moved)
  if (a.join(',') !== b.join(',')) out.push(`structured data: [${a.join(', ')}] vs [${b.join(', ')}]`)
  // Only the page content counts: the Open Waters footer carries the phrase on every page.
  const warn = (h: string) => /Not for navigation/i.test(all(h, 'main').join(' '))
  if (warn(old) !== warn(moved)) out.push(`Not for navigation: ${warn(old) ? 'present' : 'absent'} on slackwater.xyz, ${warn(moved) ? 'present' : 'absent'} here`)
  return out
}

/** The tide and current pages among sitemap <loc> URLs, as paths. Every other page of slackwater.xyz stays there; the sitemaps list no tide or current page that was dropped in the move. */
export function parityPaths(locs: string[]): string[] {
  const paths = locs.map((loc) => new URL(loc).pathname).filter((p) => /^\/(tides|currents)\//.test(p))
  return [...new Set(paths)]
}
