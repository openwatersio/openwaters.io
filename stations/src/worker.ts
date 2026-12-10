import cloudflare from '#cloudflare-handler'
import { proxyAnalytics } from '#/lib/analytics-proxy'
import { withRobots } from '#/lib/robots'

export default {
  ...cloudflare,
  async fetch(...args: Parameters<NonNullable<typeof cloudflare.fetch>>) {
    const analytics = proxyAnalytics(args[0], __ANALYTICS_PAGES__)
    if (analytics) return analytics
    return withRobots(await cloudflare.fetch!(...args))
  },
}
