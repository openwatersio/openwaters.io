import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { RootDocument as Shell } from './__root'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tanstack/react-router')>(),
  HeadContent: () => null,
  useLocation: () => ({ pathname: '/currents/en/' }),
  Scripts: () => null,
}))

describe('site document', () => {
  it('ends every page with one shared navigation footer', () => {
    const html = renderToStaticMarkup(<Shell><main>Page content</main></Shell>)
    expect(html).toContain('href="https://openwaters.io/currents/en/" aria-current="page"')
    expect(html.match(/<footer[ >]/g)).toHaveLength(1)
    expect(html).toContain('aria-label="Footer"')
    expect(html).toContain('Not for navigation.')
    expect(html.indexOf('</main>')).toBeLessThan(html.indexOf('<footer'))
  })
})
