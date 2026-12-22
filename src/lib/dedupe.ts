const STOP = new Set(["the", "a", "an", "at", "of", "and", "in", "on", "for", "with", "to", "pa", "annual", "co", "company", "inc", "llc"]);
export const normalize = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const tokens = (s: string) => new Set(normalize(s).split(" ").filter((t) => t && !STOP.has(t) && !/^(19|20)\d\d$/.test(t) && !/^\d+(st|nd|rd|th)$/.test(t)));
export const normalizeVenue = (s: string) => [...tokens(s)].sort().join(" ");

/** 0..1. Shared words over the shorter title, damped so one common word is not enough. */
export function titleSimilarity(a: string, b: string) {
  if (normalize(a) === normalize(b)) return 1;
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  const shared = [...A].filter((t) => B.has(t)).length;
  const dice = (2 * shared) / (A.size + B.size);
  const contain = shared >= 2 ? shared / Math.min(A.size, B.size) : 0;
  return Math.max(dice, contain * 0.9);
}
export function sameVenue(a: string, b: string) {
  const x = normalizeVenue(a), y = normalizeVenue(b);
  return !!x && (x === y || titleSimilarity(a, b) >= 0.7);
}
export interface Dupe { title: string; venueName: string; startTime: Date | null; isStanding: boolean }
/** The venue's own name says nothing about which event it is, unless it is the whole title. */
function withoutVenue(title: string, a: Dupe, b: Dupe) {
  const venue = new Set([...tokens(a.venueName), ...tokens(b.venueName)]);
  return [...tokens(title)].filter((t) => !venue.has(t)).join(" ") || title;
}
/** Call with candidates on the same ET day (or standing listings). */
export function isDuplicate(a: Dupe, b: Dupe) {
  if (a.isStanding !== b.isStanding || !sameVenue(a.venueName, b.venueName)) return false;
  const sim = titleSimilarity(withoutVenue(a.title, a, b), withoutVenue(b.title, a, b));
  if (a.isStanding) return sim >= 0.6;
  if (!a.startTime || !b.startTime) return false;
  const gap = Math.abs(+a.startTime - +b.startTime) / 60_000;
  // Same title at a clearly different hour is a second showing (1 PM and 4 PM trains), not a duplicate.
  return gap === 0 ? sim >= 0.5 : gap <= 30 && sim >= 0.75;
}
export const slugify = (s: string) => normalize(s).replace(/ /g, "-").slice(0, 60).replace(/-+$/, "") || "event";
