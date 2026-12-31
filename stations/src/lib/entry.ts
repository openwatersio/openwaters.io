import { proxyAnalytics } from './analytics-proxy'
import { languageRedirect } from './negotiate'
import { withRobots } from './robots'

/**
 * What the Worker answers itself, before Start sees the request: the analytics
 * proxy and the redirect for addresses without a language. Undefined for
 * everything else. Every answer passes through `withRobots`, as the pages do.
 */
export async function beforeStart(request: Request, pages: readonly string[]): Promise<Response | undefined> {
  const analytics = proxyAnalytics(request, pages)
  if (analytics) return withRobots(await analytics)
  const redirect = await languageRedirect(request)
  return redirect && withRobots(redirect)
}
