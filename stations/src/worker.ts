import cloudflare from '#cloudflare-handler'
import { withRobots } from '#/lib/robots'

export default {
  ...cloudflare,
  async fetch(...args: Parameters<NonNullable<typeof cloudflare.fetch>>) {
    return withRobots(await cloudflare.fetch!(...args))
  },
}
