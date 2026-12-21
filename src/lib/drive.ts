import { and, eq, inArray } from "drizzle-orm";
import { TOWNS } from "./constants";
import { db, driveTimeCache, zipOrigins } from "./db";
import { coordKey, type DriveMap } from "./types";

interface Pt { lat: number; lng: number }
type Leg = { miles: number; minutes: number } | null;

/** One origin to many destinations over real roads. */
async function matrix(o: Pt, dests: Pt[]): Promise<Leg[]> {
  const coords = [o, ...dests].map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const token = process.env.MAPBOX_TOKEN;
  const url = token
    ? `https://api.mapbox.com/directions-matrix/v1/mapbox/driving/${coords}?sources=0&annotations=duration,distance&access_token=${token}`
    : `${process.env.OSRM_URL || "https://router.project-osrm.org"}/table/v1/driving/${coords}?sources=0&annotations=duration,distance`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "three-towns-events/1.0" } });
  if (!res.ok) throw new Error(`Routing service answered ${res.status}`);
  const data = (await res.json()) as { durations?: (number | null)[][]; distances?: (number | null)[][] };
  return dests.map((_, i) => {
    const s = data.durations?.[0]?.[i + 1], m = data.distances?.[0]?.[i + 1];
    return s == null || m == null ? null : { miles: Math.round((m / 1609.344) * 10) / 10, minutes: Math.max(1, Math.round(s / 60)) };
  });
}

/** Cached road times. Missing entries mean "unknown"; we never fall back to straight-line distance. */
export async function driveTimes(originKey: string, origin: Pt, dests: Pt[]): Promise<DriveMap> {
  const want = new Map(dests.map((d) => [coordKey(d.lat, d.lng), d]));
  if (!want.size) return {};
  const rows = await db().select().from(driveTimeCache).where(and(eq(driveTimeCache.origin, originKey), inArray(driveTimeCache.dest, [...want.keys()])));
  const out: DriveMap = Object.fromEntries(rows.map((r) => [r.dest, { miles: r.miles, minutes: r.minutes }]));
  const missing = [...want].filter(([k]) => !out[k]);
  const size = process.env.MAPBOX_TOKEN ? 24 : 80;
  try {
    for (let i = 0; i < missing.length; i += size) {
      const batch = missing.slice(i, i + size);
      const legs = await matrix(origin, batch.map(([, p]) => p));
      const fresh = batch.flatMap(([dest], j) => { const l = legs[j]; if (l) out[dest] = l; return l ? [{ origin: originKey, dest, ...l }] : []; });
      if (fresh.length) await db().insert(driveTimeCache).values(fresh).onConflictDoNothing();
    }
  } catch (e) {
    console.error("drive times unavailable:", (e as Error).message);
  }
  return out;
}

export async function zipPoint(zip: string): Promise<Pt | null> {
  const town = TOWNS.find((t) => t.zip === zip);
  if (town) return { lat: town.lat, lng: town.lng };
  const [hit] = await db().select().from(zipOrigins).where(eq(zipOrigins.zip, zip));
  if (hit) return hit;
  const res = await fetch(`https://nominatim.openstreetmap.org/search?postalcode=${zip}&countrycodes=us&format=jsonv2&limit=1`, {
    signal: AbortSignal.timeout(6000), headers: { "User-Agent": "three-towns-events/1.0" },
  });
  if (!res.ok) throw new Error(`Geocoder answered ${res.status}`);
  const [p] = (await res.json()) as { lat: string; lon: string }[];
  if (!p) return null;
  const point = { lat: Number(p.lat), lng: Number(p.lon) };
  await db().insert(zipOrigins).values({ zip, ...point }).onConflictDoNothing();
  return point;
}
