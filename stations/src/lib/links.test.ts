import { expect, it } from 'vitest'
import { APP_STORE, APP_STORE_REVIEW, slackwaterUrl, tcdLink } from './links'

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

it('tags the App Store download link with Apple\'s provider token and a campaign, not the review sheet', () => {
  const url = new URL(APP_STORE)
  expect(`${url.origin}${url.pathname}`).toBe('https://apps.apple.com/app/slackwater-tides-current/id6813654837')
  expect(url.searchParams.get('pt')).toBe('128699520')
  expect(url.searchParams.get('ct')).toMatch(/^[a-z0-9-]{1,30}$/)
  expect(new URL(APP_STORE_REVIEW).search).toBe('?action=write-review')
})
