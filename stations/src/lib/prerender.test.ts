import { expect, it } from 'vitest'
import { prerenderPath } from './prerender'

it('leaves instant URLs to the worker while keeping station and place pages', () => {
  expect(prerenderPath('/tides/us/wa/seattle/2026-11-27T07:39-08:00')).toBe(false)
  expect(prerenderPath('/tides/us/wa/seattle/2026-11-27T07%3A39-08%3A00/')).toBe(false)
  expect(prerenderPath('/tides/us/wa/seattle/')).toBe(true)
  expect(prerenderPath('/tides/us/wa/')).toBe(true)
  expect(prerenderPath('/currents/')).toBe(true)
  expect(prerenderPath('/pricing/')).toBe(false)
  expect(prerenderPath('/')).toBe(false)
})
