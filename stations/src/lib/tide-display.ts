import { FEET_PER_METRE, height } from './format'
import { locales } from './messages'
import type { Lang } from './site'
import type { Station } from './station'

export const inFeet = (station: Station) => station.path.startsWith('/tides/us/')

export function tideHeight(level: number, station: Station, lang: Lang) {
  const feet = inFeet(station)
  const value = Number(height(feet ? level : level / FEET_PER_METRE))
  return value.toLocaleString(locales[lang], { minimumFractionDigits: 1 }) + (feet ? ' ft' : ' m')
}

export const metricTide = (station: Station, lang: Lang) => lang !== 'en' && !inFeet(station)

export function metres<T extends { level: number }>(point: T): T {
  return { ...point, level: point.level / FEET_PER_METRE }
}
