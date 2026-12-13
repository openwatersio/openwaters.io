import type { ShareCardProps } from "./render";

/**
 * Whether a share card draws the map under its text. Chart artwork needs the plain dark card so the
 * chart reads cleanly; slackwater.xyz's own cards stay plain too. An explicit background always keeps the map.
 */
export function showMap({
  artwork,
  site,
  background,
}: Pick<ShareCardProps, "artwork" | "site" | "background">): boolean {
  return background !== undefined || (!artwork && site !== "slackwater");
}
