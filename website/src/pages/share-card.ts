import type { APIRoute } from "astro";
import { shareCard } from "../utils/share-card";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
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
    const response = await shareCard({ title, description, background });
    response.headers.set("Cache-Control", "public, max-age=86400");
    return response;
  } catch (error) {
    console.error("Share card rendering failed", error);
    return new Response("Card unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
};
