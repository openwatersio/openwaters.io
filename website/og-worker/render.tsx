import { Buffer } from "node:buffer";
import interBold from "@fontsource/inter/files/inter-latin-700-normal.woff?inline";
import interBoldExt from "@fontsource/inter/files/inter-latin-ext-700-normal.woff?inline";
import interRegular from "@fontsource/inter/files/inter-latin-400-normal.woff?inline";
import interRegularExt from "@fontsource/inter/files/inter-latin-ext-400-normal.woff?inline";
import interSemibold from "@fontsource/inter/files/inter-latin-600-normal.woff?inline";
import aisMap from "../src/assets/share-ais.jpg?inline";
import shareMap from "../src/assets/share-bathymetry.png?inline";
import { showMap } from "./show-map";
import logo from "../public/favicon.svg?raw";

const svgUrl = (svg: string) =>
  `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
const logoURL = svgUrl(
  logo.replaceAll("#38bdf8", "#7dd3fc").replaceAll("#0284c7", "#38bdf8"),
);

export interface ShareCardProps {
  title: string;
  description?: string;
  background?: "bathymetry" | "ais";
  artwork?: string;
  site?: "slackwater";
}

export interface AisCardProps {
  layout: "ais";
  title: string;
  subtitle?: string;
  period?: string;
  stats: Array<{ value: string; label: string }>;
  background?: string;
  credit?: { artist: string; license: string; licenseUrl?: string };
}

// Satori renders style objects rather than the site's Tailwind stylesheet.
function ShareCard({
  title,
  description,
  background,
  artwork,
  site,
}: ShareCardProps) {
  const map = showMap({ artwork, site, background });
  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: map ? "#071421" : "#05122a",
        fontFamily: "Inter",
      }}
    >
      {map && (
        <>
          <img
            src={background === "ais" ? aisMap : shareMap}
            width={1200}
            height={630}
            style={{ position: "absolute" }}
          />
          <div
            style={{
              position: "absolute",
              width: 1200,
              height: 630,
              backgroundImage:
                "linear-gradient(135deg, #071421 5%, rgba(7,20,33,0.97) 35%, rgba(7,20,33,0.45) 60%, rgba(7,20,33,0) 90%)",
            }}
          />
        </>
      )}
      {background === "ais" && (
        <div
          style={{
            position: "absolute",
            bottom: 12,
            right: 16,
            display: "flex",
            color: "white",
            background: "rgba(7,20,33,0.8)",
            padding: "5px 8px",
            fontSize: 12,
          }}
        >
          © OpenStreetMap contributors · openstreetmap.org/copyright
        </div>
      )}
      {artwork && (
        <img
          src={artwork.startsWith("<svg") ? svgUrl(artwork) : artwork}
          width={1060}
          height={385}
          style={{
            position: "absolute",
            left: 70,
            bottom: 32,
            objectFit: "contain",
          }}
        />
      )}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: artwork ? "27px 70px" : "64px 70px",
          width: "100%",
          height: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: 38,
            color: "#60a5fa",
            fontSize: 26,
            fontWeight: 700,
          }}
        >
          {site === "slackwater" ? "slackwater.xyz" : "openwaters.io"}
        </div>
        <div
          style={{
            display: "block",
            marginTop: artwork ? 8 : 30,
            color: "white",
            fontSize: artwork ? 44 : title.length > 55 ? 60 : 76,
            fontWeight: 700,
            lineHeight: 1.08,
            maxHeight: 165,
            overflow: "hidden",
            wordBreak: "break-word",
            textWrap: "balance",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "block",
            marginTop: artwork ? 6 : 24,
            color: "#cbd5e1",
            fontSize: artwork ? 23 : 42,
            lineHeight: 1.35,
            maxHeight: artwork ? 62 : 164,
            overflow: "hidden",
            wordBreak: "break-word",
            textWrap: "pretty",
          }}
        >
          {description}
        </div>
        {!artwork && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              marginTop: "auto",
              color: "#fcfcfc",
              fontSize: 34,
              fontWeight: 600,
              letterSpacing: -1,
            }}
          >
            <img src={logoURL} width={48} height={48} />
            <span>{site === "slackwater" ? "Slackwater" : "Open Waters"}</span>
          </div>
        )}
      </div>
    </div>
  );
}
const COLORS = {
  panel: "#071421",
  label: "#60a5fa",
  title: "#ffffff",
  subtitle: "#cbd5e1",
  muted: "#94a3b8",
};

/**
 * The tallest the title and subtitle may be: two lines each. Only the longest names and places need a
 * third line, which is cut off rather than allowed to run into the numbers. These are heights rather
 * than lineClamp, because lineClamp with balanced wrapping cuts off a title that fits in two lines.
 */
const TITLE_MAX = Math.ceil(78 * 1.08 * 2);
const SUBTITLE_MAX = Math.ceil(34 * 1.3 * 2);

/** The text column's width: the card's, less its margins, so a title fits on one line. */
const TEXT = 1060;

/**
 * The panel over the map, a diagonal fade: solid at the top left, behind the title, and clear at
 * the bottom right, easing across almost the whole card so the map comes in gradually.
 */
const FADE = `linear-gradient(to top left, ${Array.from(
  { length: 21 },
  (_, i) => {
    const t = i / 20;
    const alpha = t * t * (3 - 2 * t); // smoothstep, clear at the bottom right
    return `rgba(7, 20, 33, ${alpha.toFixed(3)}) ${(3 + t * 94).toFixed(2)}%`;
  },
).join(", ")})`;

/**
 * The card: the text over the map from openwaters.io/ais/, dimmed by a quarter, which shows through
 * the fade toward the bottom right. `assets/share-map.jpg` is that map, captured at the card's size without its controls.
 */
function AisCard({
  title,
  subtitle,
  period,
  stats,
  background,
  credit,
}: AisCardProps) {
  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: COLORS.panel,
        fontFamily: "Inter",
      }}
    >
      <img
        src={background ?? aisMap}
        width={1200}
        height={630}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          opacity: 0.75,
          objectFit: "cover",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1200,
          height: 630,
          backgroundImage: FADE,
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: TEXT + 70,
          height: "100%",
          padding: "84px 0 60px 70px",
        }}
      >
        <div
          style={{
            display: "flex",
            color: COLORS.label,
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: 4,
          }}
        >
          OPEN WATERS AIS
        </div>
        <div
          style={{
            display: "block",
            marginTop: 26,
            color: COLORS.title,
            fontSize: 78,
            fontWeight: 700,
            lineHeight: 1.08,
            maxHeight: TITLE_MAX,
            overflow: "hidden",
            letterSpacing: -1,
            wordBreak: "break-word",
            textWrap: "balance",
          }}
        >
          {title}
        </div>
        {subtitle && (
          <div
            style={{
              display: "block",
              marginTop: 20,
              color: COLORS.subtitle,
              fontSize: 34,
              lineHeight: 1.3,
              maxHeight: SUBTITLE_MAX,
              overflow: "hidden",
              textWrap: "balance",
            }}
          >
            {subtitle}
          </div>
        )}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: "auto",
          }}
        >
          {period && (
            <div
              style={{
                display: "flex",
                color: COLORS.muted,
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: 3,
              }}
            >
              {period.toUpperCase()}
            </div>
          )}
          <div style={{ display: "flex", gap: 64, marginTop: 14 }}>
            {stats.map((s) => (
              <div
                key={s.label}
                style={{ display: "flex", flexDirection: "column" }}
              >
                <div
                  style={{
                    display: "flex",
                    color: COLORS.title,
                    fontSize: 68,
                    fontWeight: 700,
                  }}
                >
                  {s.value}
                </div>
                <div
                  style={{ display: "flex", color: COLORS.muted, fontSize: 26 }}
                >
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {credit && (
        // A long artist is cut short; the rest, which the licence asks for, always shows. The card
        // crops and dims the photo, so it says the photo is modified.
        <div
          style={{
            position: "absolute",
            right: 28,
            bottom: 22,
            display: "flex",
            maxWidth: 860,
            color: COLORS.subtitle,
            fontSize: 16,
            opacity: 0.85,
            whiteSpace: "nowrap",
          }}
        >
          <span
            style={{
              flexShrink: 1,
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            Photo: {credit.artist}
          </span>
          <span style={{ flexShrink: 0 }}>
            &nbsp;· modified · {credit.license}
            {credit.licenseUrl ? ` ${credit.licenseUrl}` : ""}
          </span>
        </div>
      )}
    </div>
  );
}

// Latin and Latin Extended, so Nordic and other European names render; a name in another script
// shows its letters as boxes.
const FONTS = [
  { data: interSemibold, weight: 600 },
  { data: interRegular, weight: 400 },
  { data: interRegularExt, weight: 400 },
  { data: interBold, weight: 700 },
  { data: interBoldExt, weight: 700 },
] as const;

/**
 * The last render to start, settled by the request that started it when that render is done.
 * workers-og swaps in a fresh layout engine on every render and satori looks it up again at each
 * node, so a render that starts while another waits on an image can corrupt the other's layout.
 * Each render waits for the one before, for RENDER_WAIT_MS at most: a request canceled mid-render
 * never settles its turn, and the next card must not hang on it.
 */
let turn: Promise<void> = Promise.resolve();
export const RENDER_WAIT_MS = 5000;

/** workers-og, imported when an isolate first draws a card. An import settles without any request's I/O. */
let renderer: Promise<typeof import("workers-og")> | undefined;

const fonts = FONTS.map(({ data, weight }) => ({
  name: "Inter",
  data: Uint8Array.fromBase64(data.slice(data.indexOf(",") + 1)).buffer,
  weight,
  style: "normal" as const,
}));

/**
 * The card as a 1200×630 PNG. The renderer and its wasm load only when a card is asked for. workers-og
 * logs "init RESVG" and "Already initialized" on every render, which is harmless.
 *
 * workers-og answers 200 at once and renders into the body, so a render that fails would go out as a
 * 200 with a broken image, which crawlers keep. The card is read whole first, so a failure throws.
 */
export async function shareCard(
  props: ShareCardProps | AisCardProps,
): Promise<Response> {
  const { ImageResponse } = await (renderer ??= import("workers-og"));
  const before = turn;
  let done!: () => void;
  turn = new Promise((resolve) => (done = resolve));
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    before,
    new Promise((resolve) => (timer = setTimeout(resolve, RENDER_WAIT_MS))),
  ]);
  clearTimeout(timer);
  try {
    const card =
      "layout" in props ? <AisCard {...props} /> : <ShareCard {...props} />;
    const rendering = new ImageResponse(card, {
      width: 1200,
      height: 630,
      fonts,
    });
    return new Response(await rendering.arrayBuffer(), {
      headers: { "content-type": "image/png" },
    });
  } finally {
    done();
  }
}
