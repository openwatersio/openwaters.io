import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteHeader } from './SiteHeader'

describe('site header', () => {
  const html = renderToStaticMarkup(<SiteHeader />)

  it('links the wordmark and sections to openwaters.io', () => {
    expect(html).toContain('href="https://openwaters.io/"')
    expect(html).toContain('Open Waters')
    for (const path of ['apps', 'tides', 'charts', 'ais', 'sky', 'bathymetry', 'api', 'about']) {
      expect(html).toContain(`href="https://openwaters.io/${path}/"`)
    }
  })

  it('marks Tides as the current section', () => {
    expect(html).toMatch(/href="https:\/\/openwaters\.io\/tides\/" aria-current="page"/)
  })

  it('links Discord and GitHub as the website does', () => {
    expect(html).toContain('href="https://discord.gg/HTdZ4s9unG"')
    expect(html).toContain('href="https://github.com/openwatersio"')
  })

  it('links nothing root-relative, since this Worker serves none of those pages', () => {
    expect(html).not.toMatch(/href="\/(?!\/)/)
  })
})
