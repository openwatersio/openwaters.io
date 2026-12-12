import cloudflare from '#cloudflare-handler'
import { proxyAnalytics } from '#/lib/analytics-proxy'
import { languageRedirect } from '#/lib/negotiate'
import { withRobots } from '#/lib/robots'

export default {
  ...cloudflare,
  async fetch(...args: Parameters<NonNullable<typeof cloudflare.fetch>>) {
    const analytics = proxyAnalytics(args[0], __ANALYTICS_PAGES__)
    if (analytics) return withRobots(await analytics)
    const redirect = await languageRedirect(args[0])
    if (redirect) return withRobots(redirect)
    return withRobots(await cloudflare.fetch!(...args))
  },
}
