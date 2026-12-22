import saved from "../../data/drive-times.json";
import { coordKey, type Drive, type DriveMap } from "./types";

export interface Pt { lat: number; lng: number }
export interface DriveData { from: Record<string, DriveMap>; legs: DriveMap }
const data = saved as DriveData;
const OSRM = "https://router.project-osrm.org/table/v1/driving/";

/** Real road times from each source to each destination. Runs in the browser and in scripts/. */
export async function matrix(sources: Pt[], dests: Pt[]): Promise<(Drive | null)[][]> {
  const coords = [...sources, ...dests].map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const s = sources.map((_, i) => i).join(";"), d = dests.map((_, i) => i + sources.length).join(";");
  const res = await fetch(`${OSRM}${coords}?sources=${s}&destinations=${d}&annotations=duration,distance`, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Routing service answered ${res.status}`);
  const j = (await res.json()) as { durations?: (number | null)[][]; distances?: (number | null)[][] };
  return sources.map((_, a) => dests.map((_, b) => {
    const sec = j.durations?.[a]?.[b], m = j.distances?.[a]?.[b];
    return sec == null || m == null ? null : { miles: Math.round((m / 1609.344) * 10) / 10, minutes: Math.max(1, Math.round(sec / 60)) };
  }));
}
/** Times from the three towns are worked out when the site is built. */
export const townTimes = (zip: string): DriveMap | undefined => data.from[zip];
export const legKey = (a: Pt, b: Pt) => `${coordKey(a.lat, a.lng)}|${coordKey(b.lat, b.lng)}`;
export function leg(a: { lat: number | null; lng: number | null }, b: { lat: number | null; lng: number | null }): Drive | null {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  if (coordKey(a.lat, a.lng) === coordKey(b.lat, b.lng)) return { miles: 0, minutes: 0 };
  return data.legs[legKey(a as Pt, b as Pt)] ?? null;
}

const zips = new Map<string, Promise<DriveMap>>();
/** Any other starting ZIP is looked up live from the visitor's browser. Throws a message fit to show. */
export function zipTimes(zip: string, dests: Pt[]): Promise<DriveMap> {
  const hit = zips.get(zip);
  if (hit) return hit;
  const job = (async () => {
    let places: { lat: string; lon: string }[];
    try {
      const ask = async () => {
        const r = await fetch(`https://nominatim.openstreetmap.org/search?postalcode=${zip}&countrycodes=us&format=jsonv2&limit=1`, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error();
        return r.json();
      };
      // This free service fails now and then; a second try a moment later usually works.
      places = await ask().catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(ask));
    } catch { throw new Error("ZIP lookup is unavailable right now"); }
    if (!places[0]) throw new Error(`We couldn't find ZIP ${zip}`);
    const uniq = [...new Map(dests.map((d) => [coordKey(d.lat, d.lng), d]))];
    try {
      const [row] = await matrix([{ lat: Number(places[0].lat), lng: Number(places[0].lon) }], uniq.map(([, p]) => p));
      return Object.fromEntries(uniq.flatMap(([k], i) => (row[i] ? [[k, row[i]]] : []))) as DriveMap;
    } catch { throw new Error("Drive times are unavailable right now"); }
  })();
  zips.set(zip, job);
  job.catch(() => zips.delete(zip));
  return job;
}
