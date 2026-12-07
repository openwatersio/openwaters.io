import { shareCard, type AisCardProps, type ShareCardProps } from "./render";

const MAX_BODY = 3_000_000;
const MAX_ARTWORK = 250_000;
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length <= max;
const imageData = /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+=*$/;
const optionalText = (value: unknown, max: number): boolean =>
  value === undefined || text(value, max);

function card(value: unknown): ShareCardProps | AisCardProps | undefined {
  if (!object(value) || !text(value.title, 200)) return;
  if (value.layout === "ais") {
    const { stats, credit, background } = value;
    if (!optionalText(value.subtitle, 1000) || !optionalText(value.period, 200))
      return;
    if (
      !Array.isArray(stats) ||
      stats.length > 3 ||
      !stats.every(
        (stat) =>
          object(stat) && text(stat.value, 200) && text(stat.label, 200),
      )
    )
      return;
    if (
      credit !== undefined &&
      (!object(credit) ||
        !text(credit.artist, 1000) ||
        !text(credit.license, 200) ||
        !optionalText(credit.licenseUrl, 1000))
    )
      return;
    if (
      background !== undefined &&
      (typeof background !== "string" || !imageData.test(background))
    )
      return;
    return value as unknown as AisCardProps;
  }
  if (value.layout !== undefined || !optionalText(value.description, 1000))
    return;
  if (
    value.background !== undefined &&
    value.background !== "bathymetry" &&
    value.background !== "ais"
  )
    return;
  if (value.site !== undefined && value.site !== "slackwater") return;
  const { artwork } = value;
  if (
    artwork !== undefined &&
    (typeof artwork !== "string" ||
      !(
        imageData.test(artwork) ||
        (artwork.length <= MAX_ARTWORK &&
          /^<svg[\s>][\s\S]*<\/svg>\s*$/.test(artwork))
      ))
  )
    return;
  return value as unknown as ShareCardProps;
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname !== "/render")
      return new Response(null, { status: 404 });
    if (request.method !== "POST")
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    let props;
    try {
      const body = await request.arrayBuffer();
      if (body.byteLength > MAX_BODY)
        return new Response("Card payload too large", { status: 413 });
      props = card(JSON.parse(new TextDecoder().decode(body)));
    } catch {
      return new Response("Invalid card payload", { status: 400 });
    }
    if (!props) return new Response("Invalid card payload", { status: 400 });
    try {
      return await shareCard(props);
    } catch (error) {
      console.error("Share card rendering failed", error);
      return new Response("Card unavailable", {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      });
    }
  },
};
