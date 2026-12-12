import { parseInstant } from '../routes/instant-url'
import { splitLocalPath } from './site'

/**
 * Whether the build writes this path out as a file. Only the station and place
 * trees in a published language folder: the pages kept components link to
 * elsewhere on the old site are not served by this Worker, and a crawl that
 * followed them would fail the build.
 */
export function prerenderPath(path: string): boolean {
  if (!splitLocalPath(path)) return false
  try {
    const segment = path.split('/').filter(Boolean).at(-1) ?? ''
    return !parseInstant(decodeURIComponent(segment))
  } catch { return false }
}
