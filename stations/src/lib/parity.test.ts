import { describe, expect, it } from 'vitest'
import { comparePages, parityPaths } from './parity'

interface Opts {
  header?: string
  href?: string
  row?: string
  table?: string
  warning?: boolean
  fact?: string
  types?: string[]
  h1?: string
  footerWarning?: boolean
}

function page({ header = 'Slackwater', href = '/tides/ca/', row = 'High 08:41 9.5 ft', table, warning = true, fact = 'Victoria', types = ['Place', 'FAQPage'], h1 = 'Victoria tides', footerWarning = false }: Opts): string {
  const blocks = types.map((t) => `<script type="application/ld+json">{"@context":"https://schema.org","@type":"${t}"}</script>`).join('')
  return `<html><head>${blocks}</head><body>
<header><a href="${href}">${header}</a></header>
<main><h1 class="x">${h1}</h1>
<dl><dt>Name</dt><dd>${fact}</dd></dl>
${table ?? `<table><tr><td>${row}</td></tr></table>`}
${warning ? '<p>Not for navigation</p>' : ''}
</main><footer>${header} footer${footerWarning ? ' Not for navigation.' : ''}</footer></body></html>`
}

const tide = (ft: string) => `<table><tr><td><time dateTime="2026-12-11T16:41:00Z">08:41</time></td><td>${ft} ft</td></tr></table>`

describe('comparePages', () => {
  it('accepts pages that differ only in chrome and link targets', () => {
    expect(comparePages(page({ header: 'Slackwater', href: '/tides/ca/bc/' }), page({ header: 'Open Waters', href: '/tides/en/ca/bc/' }))).toEqual([])
  })
  it('reports a changed tide row', () => {
    expect(comparePages(page({ table: tide('9.5') }), page({ table: tide('9.4') }))).toEqual([expect.stringContaining('turn')])
  })
  it('reports a missing navigation warning', () => {
    expect(comparePages(page({}), page({ warning: false }))).toEqual([expect.stringContaining('Not for navigation')])
  })
  it('reports a changed heading and fact', () => {
    const out = comparePages(page({}), page({ h1: 'Other', fact: 'Elsewhere' }))
    expect(out).toEqual([expect.stringContaining('h1'), expect.stringContaining('facts')])
  })
  it('reports changed structured data', () => {
    expect(comparePages(page({}), page({ types: ['Place'] }))).toEqual([expect.stringContaining('structured data')])
    expect(comparePages(page({}), page({ types: ['Place', 'Event'] }))).toEqual([expect.stringContaining('structured data')])
  })
  it('reports a missing warning even when the footer carries the phrase', () => {
    expect(comparePages(page({ footerWarning: true }), page({ warning: false, footerWarning: true }))).toEqual([expect.stringContaining('Not for navigation')])
  })
  it('reports pages that have no single h1, even when both are empty', () => {
    const shell = '<html><body><p>Just a moment...</p></body></html>'
    const out = comparePages(shell, shell)
    expect(out).toHaveLength(2)
    expect(out[0]).toContain('page sanity')
  })
  it('counts structured-data blocks that have no type', () => {
    const extra = page({}).replace('</head>', '<script type="application/ld+json">{}</script></head>')
    expect(comparePages(page({}), extra)).toEqual([expect.stringContaining('structured data')])
  })
})

describe('comparePages schedule layouts', () => {
  const old = '<table><caption>x</caption><tbody><tr><td>Fri</td><td>Max flood</td><td><time dateTime="2026-12-11T10:49:11.151Z">02:49</time></td><td>1.9 kn</td></tr><tr><td>Fri</td><td>Slack</td><td><time dateTime="2026-12-11T15:04:55.490Z">07:04</time></td><td></td></tr></tbody></table>'
  const fresh = '<table><caption>y</caption><tbody><tr><th colspan="3">Today Dec 11 <svg></svg>07:30 16:20</th></tr><tr><td><time datetime="2026-12-11T10:49:11.151Z">02:49</time></td><td>1.9 kn</td><td>↑ N FLOOD</td></tr><tr><td><time datetime="2026-12-11T15:04:55.490Z">07:04</time></td><td>—</td><td>• SLACK</td></tr></tbody></table>'
  it('accepts the same turns in the new schedule layout', () => {
    expect(comparePages(page({ table: old }), page({ table: fresh }))).toEqual([])
  })
  it('reports a changed value, a changed instant and a missing turn', () => {
    expect(comparePages(page({ table: old }), page({ table: fresh.replace('1.9 kn', '2.0 kn') }))).toEqual([expect.stringContaining('turn 1')])
    expect(comparePages(page({ table: old }), page({ table: fresh.replace('15:04:55', '15:05:55') }))).toEqual([expect.stringContaining('turn 2')])
    expect(comparePages(page({ table: old }), page({ table: fresh.replace(/<tr><td><time datetime="2026-12-11T15[\s\S]*?<\/tr>/, '') }))).toEqual([expect.stringContaining('turn:')])
  })
  it('matches a listing h1 on the place name before the first comma', () => {
    expect(comparePages(page({ h1: 'Washington, United States' }), page({ h1: 'Washington' }))).toEqual([])
    expect(comparePages(page({ h1: 'Washington, United States' }), page({ h1: 'Oregon' }))).toEqual([expect.stringContaining('h1')])
  })
})

describe('parityPaths', () => {
  it('keeps tide and current paths from any sitemap and drops everything else', () => {
    const locs = [
      'https://slackwater.xyz/tides/',
      'https://slackwater.xyz/tides/ca/bc/',
      'https://slackwater.xyz/currents/us/wa/',
      'https://slackwater.xyz/tides/ca/bc/',
      'https://slackwater.xyz/pricing/',
      'https://slackwater.xyz/tidesmith/',
      'https://slackwater.xyz/learn/tides/',
    ]
    expect(parityPaths(locs)).toEqual(['/tides/', '/tides/ca/bc/', '/currents/us/wa/'])
  })
})
