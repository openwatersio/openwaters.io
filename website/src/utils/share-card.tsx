import interBold from "@fontsource/inter/files/inter-latin-700-normal.woff?inline";
import interBoldExt from "@fontsource/inter/files/inter-latin-ext-700-normal.woff?inline";
import interRegular from "@fontsource/inter/files/inter-latin-400-normal.woff?inline";
import interRegularExt from "@fontsource/inter/files/inter-latin-ext-400-normal.woff?inline";
import interSemibold from "@fontsource/inter/files/inter-latin-600-normal.woff?inline";
import aisMap from "../assets/share-ais.jpg?inline";
import shareMap from "../assets/share-bathymetry.png?inline";
import logo from "../../public/favicon.svg?raw";

const logoURL = `data:image/svg+xml;base64,${btoa(logo.replaceAll("#38bdf8", "#7dd3fc").replaceAll("#0284c7", "#38bdf8"))}`;

export interface ShareCardProps {
  title: string;
  description: string;
  background?: "bathymetry" | "ais";
}

// Satori renders style objects rather than the site's Tailwind stylesheet.
function ShareCard({
  title,
  description,
  background = "bathymetry",
}: ShareCardProps) {
  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#071421",
        fontFamily: "Inter",
      }}
    >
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
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "64px 70px",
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
          openwaters.io
        </div>
        <div
          style={{
            display: "block",
            marginTop: 30,
            color: "white",
            fontSize: title.length > 55 ? 60 : 76,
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
            marginTop: 24,
            color: "#cbd5e1",
            fontSize: 42,
            lineHeight: 1.35,
            maxHeight: 164,
            overflow: "hidden",
            wordBreak: "break-word",
            textWrap: "pretty",
          }}
        >
          {description}
        </div>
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
          <span>Open Waters</span>
        </div>
      </div>
    </div>
  );
}
/** A woff file Vite has inlined as a data URL, back to its bytes. */
function bytes(dataUrl: string): ArrayBuffer {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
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

/** The fonts' bytes, decoded when an isolate first draws a card rather than for every card. */
let fonts:
  | Array<{
      name: string;
      data: ArrayBuffer;
      weight: 400 | 600 | 700;
      style: "normal";
    }>
  | undefined;

/**
 * The card as a 1200×630 PNG. The renderer and its wasm load only when a card is asked for. workers-og
 * logs "init RESVG" and "Already initialized" on every render, which is harmless.
 *
 * workers-og answers 200 at once and renders into the body, so a render that fails would go out as a
 * 200 with a broken image, which crawlers keep. The card is read whole first, so a failure throws.
 */
export async function shareCard(props: ShareCardProps): Promise<Response> {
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
    const rendering = new ImageResponse(<ShareCard {...props} />, {
      width: 1200,
      height: 630,
      fonts: (fonts ??= FONTS.map((f) => ({
        name: "Inter",
        data: bytes(f.data),
        weight: f.weight,
        style: "normal" as const,
      }))),
    });
    return new Response(await rendering.arrayBuffer(), {
      headers: { "content-type": "image/png" },
    });
  } finally {
    done();
  }
}
