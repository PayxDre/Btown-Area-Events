import { inArray } from "drizzle-orm";
import { json } from "@/lib/auth";
import { db, events } from "@/lib/db";
import { driveTimes } from "@/lib/drive";
import { coordKey } from "@/lib/types";

/** Driving legs between itinerary stops, in order: ?ids=a,b,c */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter((i) => /^[0-9a-f-]{36}$/.test(i)).slice(0, 6);
  if (ids.length < 2) return json({ legs: [] });
  const rows = await db().select({ id: events.id, lat: events.lat, lng: events.lng }).from(events).where(inArray(events.id, ids));
  const at = (id: string) => { const r = rows.find((x) => x.id === id); return r?.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : null; };
  const legs = await Promise.all(ids.slice(1).map(async (id, i) => {
    const a = at(ids[i]), b = at(id);
    if (!a || !b) return null;
    if (coordKey(a.lat, a.lng) === coordKey(b.lat, b.lng)) return { miles: 0, minutes: 0 };
    return (await driveTimes(coordKey(a.lat, a.lng), a, [b]))[coordKey(b.lat, b.lng)] ?? null;
  }));
  return json({ legs });
}
