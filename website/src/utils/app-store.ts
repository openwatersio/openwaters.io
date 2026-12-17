/** Apple's provider token for Open Waters, so App Store Connect reports a campaign's downloads. */
export const APP_STORE_PROVIDER_TOKEN = "128699520";

/**
 * Apple documents 30 characters for a campaign name in App Store Connect and 40 for the
 * `ct` token elsewhere; stay within the shorter limit.
 */
export const APP_STORE_CAMPAIGN = /^[a-z0-9-]{1,30}$/;

const SLACKWATER_LISTING =
  "https://apps.apple.com/app/slackwater-tides-current/id6813654837";

/** The Slackwater listing as the allowlisted handoff destination, tagged with a campaign. */
export function slackwaterAppStoreLink(campaign: string): string {
  if (!APP_STORE_CAMPAIGN.test(campaign))
    throw new Error(`invalid App Store campaign token: ${campaign}`);
  return `${SLACKWATER_LISTING}?pt=${APP_STORE_PROVIDER_TOKEN}&ct=${campaign}`;
}

/**
 * Release notes come from GitHub Releases, where the author links the listing as
 * `https://apps.apple.com/app/id6813654837`. In the rendered HTML, rewrite a link whose
 * whole destination is the listing, with no query or fragment (the download link), to the
 * tagged listing the site's handoff event recognizes. A destination with a query, such as
 * the review sheet, a link to another site that mentions the listing, and code samples
 * (text, not a link) are left alone.
 */
export function tagSlackwaterAppStoreHrefs(
  html: string,
  campaign: string,
): string {
  return html.replace(
    /(href=")https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:slackwater-tides-current\/)?id6813654837(?=")/g,
    (_match, attribute: string) =>
      `${attribute}${slackwaterAppStoreLink(campaign).replace(/&/g, "&amp;")}`,
  );
}
