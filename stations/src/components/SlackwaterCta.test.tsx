import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SlackwaterCta } from './SlackwaterCta'
import { loadCatalogue } from '#/lib/catalogue'
import { APP_STORE, slackwaterUrl, TESTFLIGHT_BETA } from '#/lib/links'
import type { Station } from '#/lib/station'

const render = (station?: Station, placement = 'directory-cta') =>
  renderToStaticMarkup(<SlackwaterCta station={station} placement={placement} />)

const bundled = (): Station => loadCatalogue().find((s) => s.source === 'bundled' && s.kind === 'tide' && !s.chs)!

describe('SlackwaterCta', () => {
  it('pitches the app on a listing, with art and no OS requirement', () => {
    const html = render()
    expect(html).toContain('Slackwater predicts tides and currents offline, on your phone — tides worldwide, currents across the US and Canada.')
    expect(html).toContain(`href="${APP_STORE.replace(/&/g, '&amp;')}"`)
    expect(APP_STORE).toBe('https://apps.apple.com/app/slackwater-tides-current/id6813654837?pt=128699520&ct=openwaters-tides')
    expect(html).toContain(`href="${slackwaterUrl('/', 'directory-cta').replace(/&/g, '&amp;')}"`)
    expect(html).toMatch(/<img[^>]*alt=""[^>]*aria-hidden="true"/)
    expect(html).not.toMatch(/Requires iOS/)
  })

  it('tags the link with the placement it is given', () => {
    expect(render(bundled(), 'station-app')).toContain('utm_content=station-app')
  })

  it('sends a beta station to TestFlight', () => {
    const arran = loadCatalogue().find((s) => s.path === '/currents/ca/bc/arran-rapids/')!
    const html = render(arran, 'station-app')
    expect(html).toContain('Try Arran Rapids in the Slackwater beta on TestFlight.')
    expect(html).toContain(`href="${TESTFLIGHT_BETA}"`)
    expect(html).not.toContain('apps.apple.com/app/slackwater-tides-current')
  })

  it('pitches a CHS station without promising offline', () => {
    const chs = loadCatalogue().find((s) => s.source === 'chs')!
    const html = render(chs, 'station-app')
    expect(html).toContain('Slackwater shows tides and tidal currents on your phone')
    expect(html).not.toMatch(/offline/i)
  })

  it('offers a web-only gauge only the way home', () => {
    const maizuru = loadCatalogue().find((s) => s.slug === 'maizuru')
    const html = render(maizuru, 'station-app')
    expect(html).not.toContain('apps.apple.com/app/slackwater-tides-current')
    expect(html).not.toMatch(/predicts|shows tides/)
    expect(html).toContain('utm_content=station-app')
  })

  it('sits in the content column, rounded, with no viewport breakout', () => {
    const section = render().match(/<section[^>]*>/)![0]
    expect(section).toContain('rounded-3xl')
    expect(section).not.toMatch(/w-screen|left-1\/2|translate-x/)
    expect(render()).toMatch(/<img[^>]*object-cover/)
  })

  it('stays off paper', () => {
    expect(render()).toMatch(/<section[^>]*print:hidden/)
  })
})
