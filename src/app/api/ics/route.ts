import { and, eq, inArray } from "drizzle-orm";
import { buildIcs, defaultEnd, type Stop } from "@/lib/calendar";
import { db, events } from "@/lib/db";
import { toView } from "@/lib/repo";
import { siteUrl } from "@/lib/site";
import { parseTime } from "@/lib/time";

/** ?stop=<id> or ?stop=<id>|2026-12-26T10:00|90 (local start, minutes). Repeat for a whole day. */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.getAll("stop").slice(0, 6).map((s) => s.split("|")).filter(([id]) => /^[0-9a-f-]{36}$/.test(id));
  if (!raw.length) return new Response("Missing stop", { status: 400 });
  const rows = (await db().select().from(events).where(and(inArray(events.id, raw.map(([id]) => id)), eq(events.publishState, "published")))).map(toView);
  const stops = raw.flatMap(([id, at, mins]): Stop[] => {
    const event = rows.find((r) => r.id === id);
    const start = at ? parseTime(at) : event?.startTime ? new Date(event.startTime) : null;
    if (!event || !start) return [];
    const m = Number(mins);
    return [{ event, start, end: m > 0 && m <= 1440 ? new Date(+start + m * 60_000) : defaultEnd(event, start) }];
  });
  if (!stops.length) return new Response("Not found", { status: 404 });
  const name = stops.length === 1 ? stops[0].event.slug : "my-day";
  return new Response(buildIcs(stops, siteUrl()), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `inline; filename="${name}.ics"`, "Cache-Control": "no-store" } });
}
