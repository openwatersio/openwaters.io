import { describe, expect, it } from 'vitest'
import { analyticsRouteRules } from './analytics-proxy'

const rules = analyticsRouteRules('/tides/_app/')

describe('the first-party Plausible proxy', () => {
  it('serves the basic tracker, which has no automatic outbound collector', () => {
    expect(rules['/tides/_app/js/script.js']).toEqual({ proxy: 'https://plausible.io/js/script.js' })
  })

  it('forwards events without cookies, credentials or the raw referrer', () => {
    const { proxy } = rules['/tides/_app/api/event'] as { proxy: { to: string; filterHeaders: string[] } }
    expect(proxy.to).toBe('https://plausible.io/api/event')
    expect(proxy.filterHeaders).toEqual(expect.arrayContaining(['cookie', 'authorization', 'referer']))
  })
})
