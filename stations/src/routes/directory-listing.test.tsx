import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PlaceIndex } from '#/lib/catalogue-server'
import { placeHead } from '#/lib/place-head'
import { Directory } from './-directory'

const render = (kind: 'tide' | 'current', index: Partial<PlaceIndex>) =>
  renderToStaticMarkup(
    <Directory
      kind={kind}
      page={{ page: 'place', lang: 'en', path: '/', index: { crumbs: [], sources: [], places: [], rows: [], count: 3, ...index } } as never}
    />,
  )

const text = (html: string) => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')
const trail = (html: string) => /<nav[^>]*>.*?<\/nav>/s.exec(html)![0]
const crumbText = (html: string) => text(trail(html)).split('|').filter((t) => t.trim()).join(' ')

const US = { href: '/tides/us/', label: 'United States' }
const TIDES = { href: '/tides/', label: 'Tides' }

describe('listing pages', () => {
  it('trails the place, and heads the page with its own name', () => {
    const html = render('tide', {
      name: 'Massachusetts',
      title: 'Massachusetts, United States',
      crumbs: [TIDES, US],
      count: 5,
      other: { href: '/currents/us/ma/', count: 2 },
    })
    expect(crumbText(html)).toBe('Open Waters › Tides › United States › Massachusetts')
    expect(/<li aria-current="page"[^>]*>Massachusetts<\/li>/.test(html)).toBe(true)
    expect(/<h1[^>]*>Massachusetts<\/h1>/.test(html)).toBe(true)
  })

  it('trails a country, and each kind index', () => {
    expect(crumbText(render('tide', { name: 'United States', title: 'United States', crumbs: [TIDES] }))).toBe(
      'Open Waters › Tides › United States',
    )
    expect(crumbText(render('tide', {}))).toBe('Open Waters › Tides')
    expect(crumbText(render('current', {}))).toBe('Open Waters › Currents')
  })

  it('counts this kind, then links the other kind, in one line', () => {
    const html = render('tide', { name: 'Maine', crumbs: [TIDES, US], count: 1234, other: { href: '/currents/us/me/', count: 56 } })
    expect(html).toContain('1,234 tide stations · <a href="/currents/en/us/me/"')
    expect(html).toMatch(/>56 current stations<\/a>/)
    expect(html.match(/ · /g)).toHaveLength(1)
    const current = render('current', { name: 'Maine', crumbs: [], count: 56, other: { href: '/tides/us/me/', count: 1 } })
    expect(current).toContain('56 current stations · <a href="/tides/en/us/me/"')
    expect(current).toMatch(/>1 tide station<\/a>/)
    expect(render('tide', { name: 'Maine', count: 1 })).toContain('>1 tide station</p>')
  })

  it('is the count alone where the other kind has nothing', () => {
    const html = render('tide', { name: 'Maine', crumbs: [TIDES, US], count: 7 })
    expect(html).toContain('7 tide stations</p>')
    expect(html).not.toContain('·')
  })

  it('links the currents index from the tide index, with no back link above the heading', () => {
    const html = render('tide', { count: 4000, other: { href: '/currents/', count: 2500 } })
    expect(html).toContain('4,000 tide stations · <a href="/currents/en/"')
    expect(html).toMatch(/>2,500 current stations<\/a>/)
    expect(html).not.toContain('>Current stations</a>')
  })

  it('orders breadcrumb, heading, subtitle, places, list, CTA, sources', () => {
    const html = render('tide', {
      name: 'Maine',
      crumbs: [TIDES, US],
      count: 2,
      sources: ['A', 'B'],
      other: { href: '/currents/us/me/', count: 1 },
      places: [{ href: '/tides/us/me/x/', name: 'Placeville', count: 1 }],
      rows: [{ slug: 'oslo', name: 'Oslo Station', path: '/tides/us/me/oslo/', live: true }],
    })
    const at = (s: string) => html.indexOf(s)
    const order = ['aria-label="Breadcrumb"', '<h1', 'tide stations', 'Placeville', 'data-live-key', 'Oslo Station', 'directory-cta', 'Sources: A, B.']
    const found = order.map(at)
    expect(found.every((n) => n >= 0), String(found)).toBe(true)
    expect([...found].sort((a, b) => a - b)).toEqual(found)
    expect(html).toContain('Sources: A, B.</p>')
  })

  it('says nothing of sources where there are none', () => {
    expect(render('tide', { name: 'Maine' })).not.toContain('Sources')
  })

  it('ends the index breadcrumb data with the name the page shows', () => {
    for (const [kind, shown] of [['tide', 'Tides'], ['current', 'Currents']] as const) {
      const head = placeHead(kind, 'en', { crumbs: [], sources: [], places: [], rows: [], count: 3 }, `/${kind === 'tide' ? 'tides' : 'currents'}/`)
      const list = head.scripts.map((s) => JSON.parse(s.children)).find((j) => j['@type'] === 'BreadcrumbList')
      expect(list.itemListElement.at(-1).name).toBe(shown)
    }
  })
})
