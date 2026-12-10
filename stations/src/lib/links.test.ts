import { expect, it } from 'vitest'
import { slackwaterUrl, tcdLink } from './links'

it('links a dated beta straight to its TCD asset', () => {
  expect(tcdLink('1.0.0-beta.20261009')).toEqual({
    url: 'https://github.com/openwatersio/slackwater-database/releases/download/v1.0.0-beta.20261009/slackwater-20261009.tcd',
    date: '20261009',
  })
})

it('falls back to the release list for a version without a date', () => {
  expect(tcdLink('1.0.0')).toEqual({
    url: 'https://github.com/openwatersio/slackwater-database/releases',
  })
})

it('sends marketing links to slackwater.xyz with a placement', () => {
  expect(slackwaterUrl('/pricing/', 'station-footer')).toBe(
    'https://slackwater.xyz/pricing/?utm_source=openwaters.io&utm_medium=referral&utm_content=station-footer',
  )
})

it('keeps a fragment after the tracking parameters', () => {
  expect(slackwaterUrl('/support/#help', 'station-footer')).toBe(
    'https://slackwater.xyz/support/?utm_source=openwaters.io&utm_medium=referral&utm_content=station-footer#help',
  )
})
