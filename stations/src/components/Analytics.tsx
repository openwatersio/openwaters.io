import { useEffect } from 'react'
import { startAnalytics } from '#/lib/analytics'

/** Starts the tracker once the page is interactive; it does nothing off openwaters.io. See website/ANALYTICS.md. */
export function Analytics() {
  useEffect(() => startAnalytics(__ANALYTICS_PAGES__), [])
  return null
}
