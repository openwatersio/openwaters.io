import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { loadCatalogue } from '#/lib/catalogue'
import { StationIndex } from './StationIndex'
import { SHORTCUTS } from './CurrentShortcuts'

it.each(['/currents/us/ca/', '/currents/us/wa/'])('links to published stations twice on %s and keeps the complete list', path => {
  const rows = loadCatalogue().filter(s => s.path.startsWith(path))
  const html = renderToStaticMarkup(<StationIndex kind="current" path={path} rows={rows} />)
  const [shortcuts, all] = html.split('All current stations')
  expect(all).toBeDefined()
  expect(new Set(SHORTCUTS[path]).size).toBe(6)
  for (const slug of SHORTCUTS[path]) {
    const row = rows.find(s => s.path === path + slug + '/')
    expect(row, slug).toBeDefined()
    expect(shortcuts).toContain('href="' + row!.path.replace('/currents/', '/currents/en/') + '"')
  }
  for (const row of rows) expect(all).toContain('href="' + row.path.replace('/currents/', '/currents/en/') + '"')
})
