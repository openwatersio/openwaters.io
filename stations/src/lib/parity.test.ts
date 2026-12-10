import { describe, expect, it } from 'vitest'
import { comparePages } from './parity'

interface Opts {
  header?: string
  href?: string
  row?: string
  warning?: boolean
  fact?: string
  types?: string[]
  h1?: string
}

function page({ header = 'Slackwater', href = '/tides/ca/', row = 'High 08:41 9.5 ft', warning = true, fact = 'Victoria', types = ['Place', 'FAQPage'], h1 = 'Victoria tides' }: Opts): string {
  const blocks = types.map((t) => `<script type="application/ld+json">{"@context":"https://schema.org","@type":"${t}"}</script>`).join('')
  return `<html><head>${blocks}</head><body>
<header><a href="${href}">${header}</a></header>
<main><h1 class="x">${h1}</h1>
<dl><dt>Name</dt><dd>${fact}</dd></dl>
<table><tr><td>${row}</td></tr></table>
${warning ? '<p>Not for navigation</p>' : ''}
</main><footer>${header} footer</footer></body></html>`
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
})
