import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { StationIndex } from './StationIndex'
import { loadCatalogue } from '#/lib/catalogue'
import type { StationRow } from '#/lib/catalogue-server'
import { usesReviewedRegions } from '#/lib/region-scope'
import { administrativeName } from '#/lib/administrative'
import type { Kind, Station } from '#/lib/station'


// A country page heads its rows by water where the provider named one and by
// jurisdiction otherwise, which is what `toAreaRow` builds in `catalogue-server`.
// Feeding the component `region` alone would test a row shape no page produces.
const toRow = (s: Station): StationRow => {
  const region = s.region ?? (usesReviewedRegions(s.path) ? administrativeName(s, 'en') : s.area)
  return { slug: s.slug, name: s.name, path: s.path, ...(region ? { region } : {}) }
}

const rowsFor = (kind: Kind) => loadCatalogue().filter((s) => s.kind === kind).map(toRow)

describe('StationIndex', () => {
  it('marks the stations that draw live readings, and says once what the mark means', () => {
    const rows: StationRow[] = [
      { slug: 'oslo', name: 'Oslo', path: '/tides/no/oslo/', live: true },
      { slug: 'moss', name: 'Moss', path: '/tides/no/moss/' },
    ]
    const html = renderToStaticMarkup(<StationIndex kind="tide" rows={rows} />)
    expect(html.match(/data-live(?!-)/g)).toHaveLength(1)
    // The mark is inside Oslo's link, named for a reader who can't see it.
    const oslo = /<a href="\/tides\/en\/no\/oslo\/"[^>]*>(.*?)<\/a>/.exec(html)![1]
    expect(oslo).toContain('data-live')
    expect(oslo).toContain('live readings')
    expect(/<a href="\/tides\/en\/no\/moss\/"[^>]*>(.*?)<\/a>/.exec(html)![1]).toBe('Moss')
    expect(html.match(/data-live-key/g)).toHaveLength(1)
  })

  it('links every page it lists inside the language folder', () => {
    const html = renderToStaticMarkup(
      <StationIndex
        kind="tide"
        crumbs={[{ href: '/tides/', label: 'Tides' }, { href: '/tides/us/', label: 'United States' }]}
        name="Washington"
        path="/tides/us/wa/"
        places={[{ href: '/tides/us/wa/', name: 'Washington', count: 1 }]}
        rows={[{ slug: 'oslo', name: 'Oslo', path: '/tides/no/oslo/' }]}
      />,
    )
    const hrefs = [...html.matchAll(/<a href="(\/tides\/[^"]*)"/g)].map((m) => m[1])
    expect(hrefs).toEqual(['/tides/en/', '/tides/en/us/', '/tides/en/us/wa/', '/tides/en/us/wa/', '/tides/en/no/oslo/'])
  })

  it('says nothing about live readings on a page with none', () => {
    const html = renderToStaticMarkup(<StationIndex kind="current" rows={[{ slug: 'x', name: 'X', path: '/currents/x/' }]} />)
    expect(html).not.toContain('data-live')
    expect(html).not.toMatch(/live readings/i)
  })

  it('never buries more than half of one kind under a single Elsewhere-shaped heading', () => {
    // The regression this guards: a couple of dozen curated Canadian rows (the
    // CHS gates plus `boundary-pass`) each carrying a region used to be enough
    // to flip the whole current index into "grouped", which sorted their
    // one-station headings ahead of an `Elsewhere` bucket holding the hundreds
    // of US stations - the bulk of the corpus, buried under a heading that
    // isn't a place. Nothing asserted the index's shape, so it shipped silently.
    for (const kind of ['tide', 'current'] as const) {
      const html = renderToStaticMarkup(<StationIndex kind={kind} rows={rowsFor(kind)} />)
      const totalLinks = (html.match(/<a href="\/(tides|currents)\//g) ?? []).length
      // `Elsewhere` sorts last, so every station link after its label is in it.
      const elsewhere = html.split('>Elsewhere</p>')[1]
      const elsewhereLinks = elsewhere ? (elsewhere.match(/<a href="\/(tides|currents)\//g) ?? []).length : 0
      expect(elsewhereLinks, kind).toBeLessThanOrEqual(totalLinks / 2)
    }
  })

  it('heads the current index by jurisdiction, as the tide index is', () => {
    // A current row is placed the same way a tide row is, so the worldwide
    // list reads as states and provinces rather than 2,557 names in one column.
    const html = renderToStaticMarkup(<StationIndex kind="current" rows={rowsFor('current')} />)
    expect(html).toContain('>Washington<')
    expect(html).toContain('>Maine<')
  })

  it('groups a page the water names, and leaves one it does not flat', () => {
    // Two real pages rather than the whole corpus, because the threshold is
    // per page now. Japan's rows are 99% placed and read as prefectures;
    // Alaska's are 49%, and grouping those would put more stations under
    // `Elsewhere` than under every real heading combined.
    const inCountry = (country: string) =>
      loadCatalogue().filter((s) => s.kind === 'tide' && s.country === country)
    const crumbs = [{ href: '/tides/', label: 'Tides' }]
    const japan = renderToStaticMarkup(<StationIndex kind="tide" crumbs={crumbs} rows={inCountry('Japan').map(toRow)} />)
    expect(japan).toContain('>Hokkaido</p>')

    // A subdivision page heads by water alone — the jurisdiction is its title.
    const alaska = inCountry('United States')
      .filter((s) => s.state === 'AK')
      .map((s) => ({ slug: s.slug, name: s.name, path: s.path, ...(s.region ? { region: s.region } : {}) }))
    expect(alaska.length).toBeGreaterThan(100)
    expect(renderToStaticMarkup(<StationIndex kind="tide" crumbs={crumbs} rows={alaska} />)).not.toContain('</p><ul')
  })

  it('labels the water without making it a heading', () => {
    // A heading per water put 93 H2s on Washington's page. Search engines read
    // headings as the page's outline, and 93 of them is no outline at all.
    const crumbs = [{ href: '/tides/', label: 'Tides' }, { href: '/tides/us/', label: 'United States' }]
    const washington = loadCatalogue()
      .filter((s) => s.kind === 'tide' && s.path.startsWith('/tides/us/wa/'))
      .map((s) => ({ slug: s.slug, name: s.name, path: s.path, ...(s.region ? { region: s.region } : {}) }))
    const html = renderToStaticMarkup(<StationIndex kind="tide" crumbs={crumbs} name="Washington" rows={washington} />)
    expect(html).toContain('</p><ul')
    expect((html.match(/<h1/g) ?? []).length).toBe(1)
    expect(html).not.toContain('<h2')
  })

  it('ends the breadcrumb row with a language menu for the place', () => {
    const html = renderToStaticMarkup(<StationIndex kind="tide" path="/tides/us/wa/" name="Washington" crumbs={[{ href: '/tides/', label: 'Tides' }]} rows={[]} />)
    const row = /<div class="[^"]*border-b border-sw-steel\/20.*?<\/details>/s.exec(html)![0]
    expect(row.indexOf('<details')).toBeGreaterThan(row.indexOf('all tides'))
    expect(row).toContain('href="/tides/en/us/wa/"')
  })

  it('offers developers their way in on the kind roots only', () => {
    const tides = renderToStaticMarkup(<StationIndex kind="tide" path="/tides/" rows={[]} />)
    expect(tides).toContain('For developers')
    for (const href of ['/api/tides/', '/tides/slackwater/', '/tides/database/', '/tides/harmonics/'])
      expect(tides).toContain(`<a href="${href}"`)
    // The block sits below the app pitch and above the sources.
    const html = renderToStaticMarkup(<StationIndex kind="tide" rows={[]} sources={['NOAA']} />)
    expect(html.indexOf('For developers')).toBeGreaterThan(html.indexOf('Slackwater'))
    expect(html.indexOf('For developers')).toBeLessThan(html.indexOf('Sources:'))

    const currents = renderToStaticMarkup(<StationIndex kind="current" path="/currents/" rows={[]} />)
    expect(currents).toContain('For developers')
    expect(currents).toContain('<a href="/api/currents/"')
    expect(currents).not.toContain('/api/tides/')

    const place = renderToStaticMarkup(
      <StationIndex kind="tide" path="/tides/us/" name="United States" crumbs={[{ href: '/tides/', label: 'Tides' }]} rows={[]} />,
    )
    expect(place).not.toContain('For developers')
  })

  it('falls back to the kind root without a path', () => {
    const html = renderToStaticMarkup(<StationIndex kind="current" rows={[]} />)
    expect(/<details.*?<\/details>/s.exec(html)![0]).toContain('href="/currents/en/"')
  })
})
