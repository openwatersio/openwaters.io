import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteHeader } from './SiteHeader'

describe('site header', () => {
  const html = renderToStaticMarkup(<SiteHeader pathname="/tides/en/" />)

  it('links the wordmark and sections to openwaters.io', () => {
    expect(html).toContain('href="https://openwaters.io/"')
    expect(html).toContain('Open Waters')
    for (const path of ['apps', 'tides/en', 'currents/en', 'charts', 'ais', 'sky', 'bathymetry', 'api', 'about']) {
      expect(html).toContain(`href="https://openwaters.io/${path}/"`)
    }
  })

  it.each(['tides/en', 'currents/en', 'currents/fr'])('marks the section for %s in both menus', prefix => {
    const section = prefix.split('/')[0]
    const markup = renderToStaticMarkup(<SiteHeader pathname={`/${prefix}/us/wa/`} />)
    const active = [...markup.matchAll(/href="([^"]+)" aria-current="page"/g)].map(match => match[1])
    const url = `https://openwaters.io/${section}/en/`
    expect(active).toEqual([url, url])
  })

  it('links Discord and GitHub as the website does', () => {
    expect(html).toContain('href="https://discord.gg/HTdZ4s9unG"')
    expect(html).toContain('href="https://github.com/openwatersio"')
  })

  it('links nothing root-relative, since this Worker serves none of those pages', () => {
    expect(html).not.toMatch(/href="\/(?!\/)/)
  })
})
