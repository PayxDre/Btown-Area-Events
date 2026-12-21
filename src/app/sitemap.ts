import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { LANDING } from "@/lib/landing";
import { listPublished } from "@/lib/repo";
import { siteUrl } from "@/lib/site";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const s = siteUrl();
  return [{ url: s, changeFrequency: "daily" }, ...Object.keys(LANDING).map((k) => ({ url: `${s}/${k}`, changeFrequency: "daily" as const })), ...(await listPublished()).map((e) => ({ url: `${s}/events/${e.slug}` }))];
}
