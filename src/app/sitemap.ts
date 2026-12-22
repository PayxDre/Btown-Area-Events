import type { MetadataRoute } from "next";
import { listPublished } from "@/lib/data";
import { LANDING } from "@/lib/landing";
import { siteUrl } from "@/lib/site";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  const s = siteUrl();
  return [{ url: `${s}/`, changeFrequency: "daily" }, ...Object.keys(LANDING).map((k) => ({ url: `${s}/${k}/`, changeFrequency: "daily" as const })), ...listPublished().map((e) => ({ url: `${s}/events/${e.slug}/` }))];
}
