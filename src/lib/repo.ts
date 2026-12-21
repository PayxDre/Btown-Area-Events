import { and, asc, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { db, events, type EventRow } from "./db";
import type { EventView } from "./types";

const iso = (d: Date | null) => d?.toISOString() ?? null;
export const toView = (e: EventRow): EventView => ({
  id: e.id, slug: e.slug, title: e.title, town: e.town, startTime: iso(e.startTime), endTime: iso(e.endTime), allDay: e.allDay,
  venueName: e.venueName, address: e.address, lat: e.lat, lng: e.lng, setting: e.setting, costLabel: e.costLabel, isFree: e.isFree, priceMin: e.priceMin,
  ageGroups: e.ageGroups, categories: e.categories, timeWindows: e.timeWindows, description: e.description, sourceUrl: e.sourceUrl,
  imageUrl: e.imageUrl, imageCredit: e.imageCredit, ticketStatus: e.ticketStatus, status: e.status, sellOutRisk: e.sellOutRisk,
  registrationDeadline: iso(e.registrationDeadline), isStanding: e.isStanding, openDays: e.openDays, closedDates: e.closedDates,
  hoursNote: e.hoursNote, editorsPick: e.editorsPick, verifiedAt: iso(e.verifiedAt),
});
/** Not over yet: ends in the future, or (no end time) started within the last day. The client trims further. */
const notOver = () => or(gte(events.endTime, sql`now()`), and(isNull(events.endTime), gte(events.startTime, sql`now() - interval '1 day'`)));

export async function listPublished(): Promise<EventView[]> {
  const rows = await db().select().from(events)
    .where(and(eq(events.publishState, "published"), or(eq(events.isStanding, true), notOver())))
    .orderBy(asc(events.startTime)).limit(800);
  return rows.map(toView);
}
export async function getPublished(slug: string) {
  const [row] = await db().select().from(events).where(and(eq(events.slug, slug), eq(events.publishState, "published")));
  return row ? toView(row) : null;
}
export const listForAgent = (days: number) =>
  db().select().from(events).where(or(eq(events.isStanding, true), and(notOver(), lte(events.startTime, sql`now() + make_interval(days => ${days})`)))).orderBy(asc(events.startTime));
export const listForAdmin = () =>
  db().select().from(events).where(or(eq(events.isStanding, true), eq(events.publishState, "pending"), gte(events.startTime, sql`now() - interval '7 days'`)))
    .orderBy(desc(events.needsReview), asc(events.startTime)).limit(1000);
