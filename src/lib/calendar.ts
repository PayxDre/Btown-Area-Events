import { fmtWhen } from "./time";
import { mapsUrl } from "./geo";
import type { EventView } from "./types";

export interface Stop { event: EventView; start: Date; end: Date }
const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
/** RFC 5545: lines are at most 75 octets, continued with a leading space. */
function fold(line: string) {
  const out: string[] = []; let cur = "", bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ""; bytes = 0; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}
export function buildIcs(stops: Stop[], site: string, now = new Date()) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Three Towns//Events//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const { event: e, start, end } of stops) {
    const url = `${site}/events/${e.slug}/`;
    lines.push("BEGIN:VEVENT", `UID:${e.id}-${stamp(start)}@threetowns`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(`${e.venueName}, ${e.address}`)}`, `DESCRIPTION:${esc(`${e.description}\n\nCost: ${e.costLabel}\n${e.sourceUrl ?? url}`)}`, `URL:${url}`, "END:VEVENT");
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n");
}
export const defaultEnd = (e: EventView, start: Date) => (e.endTime && !e.isStanding ? new Date(e.endTime) : new Date(+start + 90 * 60_000));
export function googleUrl(e: EventView) {
  if (!e.startTime) return null;
  const s = new Date(e.startTime);
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${stamp(s)}/${stamp(defaultEnd(e, s))}`, location: `${e.venueName}, ${e.address}`, details: `${e.description}\n\n${e.sourceUrl ?? ""}`.trim() });
  return `https://calendar.google.com/calendar/render?${q}`;
}
export const shareText = (e: EventView, url: string) =>
  `${e.title}\n${e.isStanding ? e.hoursNote ?? "Open year-round" : fmtWhen(e)}\n${e.venueName}\n${e.costLabel}\n${url}`;
export const directions = (e: EventView) => mapsUrl(e.venueName, e.address);
