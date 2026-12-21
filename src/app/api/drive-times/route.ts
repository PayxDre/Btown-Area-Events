import { json, limited } from "@/lib/auth";
import { driveTimes, zipPoint } from "@/lib/drive";
import { TOWNS } from "@/lib/constants";
import { listPublished } from "@/lib/repo";

export async function GET(req: Request) {
  const zip = new URL(req.url).searchParams.get("zip") ?? "";
  if (!/^\d{5}$/.test(zip)) return json({ error: "Enter a 5-digit ZIP" }, 400);
  if (!TOWNS.some((t) => t.zip === zip) && (await limited(req, "zip", 20, 3600))) return json({ error: "Too many ZIP lookups. Try again in an hour." }, 429);
  let origin;
  try { origin = await zipPoint(zip); } catch { return json({ error: "ZIP lookup is unavailable right now" }, 503); }
  if (!origin) return json({ error: `We couldn't find ZIP ${zip}` }, 404);
  const dests = (await listPublished()).flatMap((e) => (e.lat != null && e.lng != null ? [{ lat: e.lat, lng: e.lng }] : []));
  return json({ zip, times: await driveTimes(zip, origin, dests) });
}
