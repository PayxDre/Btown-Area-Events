import { json, requireIngestKey } from "@/lib/auth";
import { db, venues } from "@/lib/db";
import { listForAgent } from "@/lib/repo";
import { dayKey, fmtWhen } from "@/lib/time";

export async function GET(req: Request) {
  const denied = requireIngestKey(req);
  if (denied) return denied;
  const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 30));
  const [rows, known] = await Promise.all([listForAgent(days), db().select().from(venues)]);
  return json({
    today_et: dayKey(new Date()), days,
    events: rows.map((e) => ({
      id: e.id, title: e.title, town: e.town, start_time: e.startTime, end_time: e.endTime,
      when: e.isStanding ? e.hoursNote : fmtWhen({ startTime: e.startTime!.toISOString(), endTime: e.endTime?.toISOString() ?? null, allDay: e.allDay }),
      venue_name: e.venueName, address: e.address, cost_label: e.costLabel, ticket_status: e.ticketStatus, status: e.status, source_url: e.sourceUrl,
      has_image: !!e.imageUrl, is_standing: e.isStanding, publish_state: e.publishState, needs_review: e.needsReview, verified_at: e.verifiedAt,
    })),
    venues: known.map(({ name, aliases, town, address, lat, lng, website }) => ({ name, aliases, town, address, lat, lng, website })),
  });
}
