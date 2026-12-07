type OgBinding = { fetch(url: string, init: RequestInit): Promise<Response> };

export async function serveShareCard(
  request: Request,
  url: URL,
  og: OgBinding,
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const title = url.searchParams.get("title") ?? "Open Waters";
  const description =
    url.searchParams.get("description") ??
    "Open source marine software and data";
  const background = url.searchParams.get("background") ?? "bathymetry";
  if (background !== "bathymetry" && background !== "ais") {
    return new Response("Unknown card background", { status: 400 });
  }
  if (title.length > 200 || description.length > 1000) {
    return new Response("Card text is too long", { status: 400 });
  }
  try {
    const response = await og.fetch("https://og.internal/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, background }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`OG service returned ${response.status}`);
    }
    if (request.method === "HEAD") await response.body?.cancel();
    return new Response(request.method === "HEAD" ? null : response.body, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (error) {
    console.error("Share card rendering failed", error);
    return new Response("Card unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
