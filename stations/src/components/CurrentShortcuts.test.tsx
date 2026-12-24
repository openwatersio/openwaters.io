import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { loadCatalogue } from '#/lib/catalogue'
import { StationIndex } from './StationIndex'
import { SHORTCUTS, validateShortcuts, placeSources } from '#/lib/current-shortcuts'

it.each(['/currents/us/ca/', '/currents/us/wa/'])('links to published stations twice on %s and keeps the complete list', path => {
  const rows = loadCatalogue().filter(s => s.path.startsWith(path))
  const html = renderToStaticMarkup(<StationIndex kind="current" path={path} rows={rows} />)
  const [shortcuts, all] = html.split('All current stations')
  expect(all).toBeDefined()
  expect(new Set(SHORTCUTS[path]).size).toBe(6)
  for (const slug of SHORTCUTS[path]) {
    const row = rows.find(s => s.path === path + slug + '/')
    expect(row, slug).toBeDefined()
    expect(shortcuts).toContain(row!.name)
    expect(shortcuts).toContain('href="' + row!.path.replace('/currents/', '/currents/en/') + '"')
  }
  for (const row of rows) expect(all).toContain('href="' + row.path.replace('/currents/', '/currents/en/') + '"')
})

it('rejects a missing shortcut before publishing and dates only the pages that use it', () => {
  const paths = new Set(loadCatalogue().map(s => s.path))
  paths.delete('/currents/us/wa/san-juan-channel/')
  expect(() => validateShortcuts(paths)).toThrow('/currents/us/wa/san-juan-channel/')
  const source = './src/components/CurrentShortcuts.tsx'
  expect(placeSources('/currents/us/wa/')).toContain(source)
  expect(placeSources('/currents/us/ca/')).toContain(source)
  expect(placeSources('/tides/us/wa/')).not.toContain(source)
  expect(placeSources('/currents/us/fl/')).not.toContain(source)
})

it('tracks the English map only on hubs and shared search on all directories', () => {
  expect(placeSources('/tides/fr/', 'fr')).toContain('./src/lib/regions.json')
  const map = './src/components/StationFinder.tsx'
  expect(placeSources('/tides/', 'en')).toContain(map)
  expect(placeSources('/currents/', 'en')).toContain(map)
  expect(placeSources('/tides/', 'fr')).not.toContain(map)
  expect(placeSources('/tides/us/wa/', 'en')).not.toContain(map)
  expect(placeSources('/tides/us/wa/', 'en')).toContain('./src/components/SearchBar.tsx')
})
