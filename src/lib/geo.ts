import { TOWNS, TOWN_IDS, type TownId } from "./constants";

/** Guardrail only. Straight-line distance is never shown to visitors. */
function milesFrom(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lng2 - lng1) * r) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(a));
}
export const MAX_MILES_FROM_TOWN = 5.5;
export const inCoverageArea = (lat: number, lng: number) =>
  TOWNS.some((t) => milesFrom(lat, lng, t.lat, t.lng) <= MAX_MILES_FROM_TOWN);

const ZIPS = new Set<string>(TOWNS.map((t) => t.zip));
// Mailing cities that may appear on addresses inside the three towns' shared communities.
const LOCAL_CITIES = new Set<string>([...TOWN_IDS, "new hanover", "new hanover township", "douglass", "douglassville", "douglass township", "douglass twp",
  "colebrookdale", "colebrookdale township", "upper pottsgrove", "lower pottsgrove", "west pottsgrove", "pottsgrove", "stowe", "sanatoga"]);

/** Reads the city out of "…, City, PA 19xxx", so "Reading Ave, Boyertown" is never mistaken for Reading. */
export function parseAddress(address: string): { city: string | null; zip: string | null } {
  const zip = /\b(?:PA|Pennsylvania)\.?,?\s+(\d{5})(?:-\d{4})?\b/i.exec(address)?.[1] ?? /\b(\d{5})(?:-\d{4})?\s*(?:,?\s*(?:US|USA|United States))?\s*$/i.exec(address)?.[1] ?? null;
  const city = /(?:^|,)\s*([A-Za-z .'-]+?)\s*,?\s+(?:PA|Pennsylvania)\b/i.exec(address)?.[1]?.trim().toLowerCase() ?? null;
  return { city, zip };
}

export function checkLocation(e: { town: string; address: string; lat?: number | null; lng?: number | null; knownVenue?: boolean }): string[] {
  const errors: string[] = [];
  if (!TOWN_IDS.includes(e.town as TownId)) errors.push(`town must be one of ${TOWN_IDS.join(", ")}`);
  if (e.lat != null && e.lng != null && !inCoverageArea(e.lat, e.lng)) errors.push("coordinates are outside the Boyertown / Gilbertsville / Pottstown area");
  if (e.knownVenue) return errors; // vetted border venues such as Norco Fire Co. (19465)
  const { city, zip } = parseAddress(e.address);
  if (zip && !ZIPS.has(zip)) errors.push(`ZIP ${zip} is outside 19512 / 19525 / 19464`);
  else if (!zip && city && !LOCAL_CITIES.has(city)) errors.push(`"${city}" is outside the three towns`);
  else if (!zip && !city && (e.lat == null || e.lng == null)) errors.push("address needs a city or ZIP, or send lat/lng");
  return errors;
}
export const mapsUrl = (venue: string, address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue} ${address}`.trim()).replace(/%20/g, "+")}`;
