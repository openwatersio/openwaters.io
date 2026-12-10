import { describe, expect, it } from 'vitest'
import { comparePages, parityPaths } from './parity'

interface Opts {
  header?: string
  href?: string
  row?: string
  warning?: boolean
  fact?: string
  types?: string[]
  h1?: string
  footerWarning?: boolean
}

function page({ header = 'Slackwater', href = '/tides/ca/', row = 'High 08:41 9.5 ft', warning = true, fact = 'Victoria', types = ['Place', 'FAQPage'], h1 = 'Victoria tides', footerWarning = false }: Opts): string {
  const blocks = types.map((t) => `<script type="application/ld+json">{"@context":"https://schema.org","@type":"${t}"}</script>`).join('')
  return `<html><head>${blocks}</head><body>
<header><a href="${href}">${header}</a></header>
<main><h1 class="x">${h1}</h1>
<dl><dt>Name</dt><dd>${fact}</dd></dl>
<table><tr><td>${row}</td></tr></table>
${warning ? '<p>Not for navigation</p>' : ''}
</main><footer>${header} footer${footerWarning ? ' Not for navigation.' : ''}</footer></body></html>`
}

describe('comparePages', () => {
  it('accepts pages that differ only in chrome and link targets', () => {
    expect(comparePages(page({ header: 'Slackwater', href: '/tides/ca/bc/' }), page({ header: 'Open Waters', href: '/tides/en/ca/bc/' }))).toEqual([])
  })
  it('reports a changed tide row', () => {
    expect(comparePages(page({ row: 'High 08:41 9.5 ft' }), page({ row: 'High 08:41 9.4 ft' }))).toEqual([expect.stringContaining('table')])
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
