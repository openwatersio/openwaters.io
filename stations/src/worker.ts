import cloudflare from '#cloudflare-handler'
import { beforeStart } from '#/lib/entry'
import { withRobots } from '#/lib/robots'

export default {
  ...cloudflare,
  async fetch(...args: Parameters<NonNullable<typeof cloudflare.fetch>>) {
    const early = await beforeStart(args[0], __ANALYTICS_PAGES__)
    return early ?? withRobots(await cloudflare.fetch!(...args))
  },
}
