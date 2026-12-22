import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { loadCatalogue } from '#/lib/catalogue'
import { resolvePath } from '#/lib/catalogue-server'
import { StationPage } from './StationPage'
import { StationIndex } from './StationIndex'

// Exercise the draft editions without publishing any of their routes.
vi.mock('#/lib/site', async importOriginal => {
  const site = await importOriginal<typeof import('#/lib/site')>()
  const editions = ['en', 'de', 'fr', 'es'] as const
  return {
    ...site,
    LANGS: editions,
    isLang: (code: string) => editions.some(lang => lang === code),
    languagesFor: (path: string) => site.languagesFor(path, editions),
  }
})

vi.mock('@tanstack/react-start', () => {
  const builder = { validator: () => builder, handler: (fn: unknown) => fn }
  return { createServerFn: () => builder }
})

const catalogue = loadCatalogue().filter(s => s.kind === 'tide')

it.each([
  ['de', 'de', 'Gezeitenstationen', 'Nicht zur Navigation geeignet.', /^\/tides\/de\//],
  ['fr', 'fr', 'Stations de marée', 'Non destiné à la navigation.', /^\/tides\/(ca\/(qc|nb)|fr|pm|pf|bl|gp)\//],
  ['es', 'mx', 'Estaciones de mareas', 'No usar para la navegación.', /^\/tides\/(us\/pr|mx|pr|es|ar|cl|co|cr|cu|do|ec|gt|hn|ni|pa|pe|sv|ve)\//],
] as const)('renders the %s finder and a station with only eligible neighbours', async (lang, country, heading, warning, eligible) => {
  const root = await resolvePath({ data: { kind: 'tide', path: '/tides/', lang } })
  if (root?.page !== 'place') throw Error('missing finder')
  const expected = catalogue.filter(s => eligible.test(s.path))
  expect(root.index.count).toBe(expected.length)
  const finder = renderToStaticMarkup(<StationIndex lang={lang} kind="tide" {...root.index} />)
  expect(finder).toContain(heading)
  expect(finder).toContain(`href="/tides/${lang}/${country}/"`)
  const found = new Set<string>()
  const visit = async (path: string) => {
    const page = await resolvePath({ data: { kind: 'tide', path, lang } })
    if (page?.page !== 'place') throw Error(path)
    for (const row of page.index.rows) found.add(row.path)
    for (const child of page.index.places) await visit(child.href)
  }
  await visit('/tides/')
  expect(found).toEqual(new Set(expected.map(s => s.path)))
  const sample = expected.find(s => s.path.startsWith(`/tides/${country}/`) && s.source === 'bundled')!
  const page = await resolvePath({ data: { kind: 'tide', path: sample.path, lang } })
  if (page?.page !== 'station') throw Error(sample.path)
  for (const row of page.nearby) expect(row.path).toMatch(eligible)
  const html = renderToStaticMarkup(<StationPage {...page} lang={lang} now={new Date('2026-12-22T12:00Z')} />)
  expect(html).toContain(warning)
  expect(html).toContain(sample.name.replaceAll('&', '&amp;').replaceAll("'", '&#x27;'))
})

it.each(['de', 'fr', 'es'] as const)('checks %s station copy, units and preview artwork across the catalogue', async lang => {
  const { languagesFor } = await import('#/lib/site')
  const { words } = await import('#/lib/words')
  const { translatedCard, serveStationCard } = await import('#/lib/og-image')
  const { directoryHead } = await import('#/routes/-directory')
  const at = new Date('2026-12-22T12:00Z')
  const rendered = new Set<string>()
  for (const station of catalogue.filter(s => languagesFor(s.path).includes(lang))) {
    const page = await resolvePath({ data: { kind: 'tide', path: station.path, lang } })
    if (page?.page !== 'station') throw Error(station.path)
    const head = directoryHead('tide', { ...page, lang })
    const metadata = JSON.stringify(head)
    if (!metadata.includes('&lang=' + lang) || !metadata.includes('/tides/' + lang + '/')) throw Error(station.path)
    const html = renderToStaticMarkup(<StationPage {...page} lang={lang} now={at} selectedAt={at} />)
    const card = translatedCard(station, at, lang)
    const units = words(lang, station.path.startsWith('/tides/us/') ? 'feet' : 'metres')
    if (!html.includes(units) || !html.includes(words(lang, 'facts'))) throw Error(station.path)
    if (/Not for navigation|Station facts|Browse <a|Search stations|Download on the App Store|Time zone|All tide stations|High tide|Low tide|NaN|Infinity/.test(html)) throw Error(station.path)
    if (station.source === 'bundled') {
      const outlook = html.match(/<figure[^>]*>([\s\S]*?)<\/figure>/)?.[1]
      if (!outlook?.includes(words(lang, 'bars')) || outlook.match(/<li[ >]/g)?.length !== 7 ||
          outlook.match(/aria-current="date"/g)?.length !== 1) throw Error('Invalid range outlook at ' + station.path)
      if (!html.includes('<polyline') || !card.includes(units) || !card.includes('<polyline')) throw Error(station.path)
      if (!station.path.startsWith('/tides/us/') && /\d ft\b/.test(html + card)) throw Error(station.path)
    } else if (html.includes('<polyline') || !card.includes(words(lang, 'based'))) throw Error(station.path)
    if (!rendered.has(station.source)) {
      const response = await serveStationCard(new Request('https://openwaters.io/test.png?lang=' + lang), station, at)
      expect(response.headers.get('content-type')).toBe('image/png')
      expect(new Uint8Array(await response.arrayBuffer()).slice(0, 4)).toEqual(new Uint8Array([137, 80, 78, 71]))
      rendered.add(station.source)
    }
  }
  expect(rendered.has('bundled')).toBe(true)
}, 120_000)

it('shows French Canadian observations and predictions in metres after the browser receives them', () => {
  const station = catalogue.find(s => s.source === 'chs' && s.path.startsWith('/tides/ca/qc/'))!
  const now = new Date('2026-12-22T12:00Z')
  const samples = [-1, 0, 1].map(i => ({ time: new Date(+now + i * 3600000), level: i === 0 ? 6.2 : 0 }))
  const html = renderToStaticMarkup(
    <StationPage lang="fr" now={now} station={station} fetched={{
      kind: 'tide', samples, turns: [{ ...samples[1], high: true }],
    }} liveReadings={samples.slice(0, 2)} />,
  )
  expect(html).toContain('1,9 m')
  expect(html).toContain('Service hydrographique du Canada')
  expect(html).toContain('Zéro des cartes')
  expect(html).toContain('Mesures provisoires')
  expect(html).not.toContain('<figure')
  expect(html).not.toContain(' ft')
})

it.each(['de', 'fr', 'es'] as const)('does not offer mainland US or out-of-scope Canadian current stations in %s', async lang => {
  const page = await resolvePath({ data: { kind: 'current', path: '/currents/', lang } })
  if (page?.page !== 'place') throw Error('missing finder')
  expect(page.index.count).toBe(0)
  expect(page.index.rows).toEqual([])
  expect(page.index.places).toEqual([])
})
