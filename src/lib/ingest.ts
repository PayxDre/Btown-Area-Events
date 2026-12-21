import { randomBytes } from "node:crypto";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { AGE_GROUPS, CATEGORIES, SETTINGS, STATUSES, TICKET_STATUSES, TIME_WINDOWS, TOWN_IDS, ids } from "./constants";
import { db, events, venues, type EventRow, type NewEvent, type VenueRow } from "./db";
import { isDuplicate, sameVenue, slugify } from "./dedupe";
import { checkLocation } from "./geo";
import { isHostedImage } from "./storage";
import { addDays, dayKey, deriveWindows, etToDate, parseTime } from "./time";

const httpUrl = z.string().max(1000).refine((u) => { try { return ["http:", "https:"].includes(new URL(u).protocol); } catch { return false; } }, "must be an http(s) URL");
const notYelp = httpUrl.refine((u) => !/(^|\.)yelp\.[a-z.]+$/i.test(new URL(u).hostname), "Yelp links are not allowed");
const lower = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : v);
const time = z.string().transform((s, ctx) => { const d = parseTime(s); if (!d) { ctx.addIssue({ code: "custom", message: "use ISO 8601, e.g. 2026-12-26T10:00 (read as ET) or with an offset" }); return z.NEVER; } return d; });
const list = <T extends [string, ...string[]]>(v: T) => z.array(z.preprocess(lower, z.enum(v))).max(20).transform((a) => [...new Set(a)] as string[]);

export const eventInput = z.object({
  title: z.string().trim().min(3).max(160),
  town: z.preprocess(lower, z.enum(TOWN_IDS)),
  start_time: time.nullish(), end_time: time.nullish(), all_day: z.boolean().default(false),
  venue_name: z.string().trim().min(2).max(160), address: z.string().trim().min(5).max(250),
  lat: z.number().min(-90).max(90).nullish(), lng: z.number().min(-180).max(180).nullish(),
  indoor_outdoor: z.preprocess((v) => { const s = lower(v); return s === "both" || s === "indoor/outdoor" ? "covered" : s; }, z.enum(ids(SETTINGS))),
  cost_label: z.string().trim().min(1).max(160), is_free: z.boolean(), price_min: z.number().min(0).nullish(),
  age_groups: list(ids(AGE_GROUPS)).refine((a) => a.length > 0, "at least one"), categories: list(ids(CATEGORIES)).refine((a) => a.length > 0, "at least one"),
  time_windows: list(ids(TIME_WINDOWS)).default([]),
  description: z.string().trim().min(10).max(1200), source_url: notYelp.nullish(), image_url: httpUrl.nullish(), image_credit: z.string().max(160).nullish(),
  ticket_status: z.preprocess((v) => (typeof v === "string" ? v.trim().toLowerCase().replace(/-/g, "_") : v), z.enum(ids(TICKET_STATUSES))),
  status: z.preprocess(lower, z.enum(ids(STATUSES))).default("confirmed"),
  sell_out_risk: z.boolean().default(false), registration_deadline: time.nullish(),
  is_standing: z.boolean().default(false), open_days: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  closed_dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(60).default([]), hours_note: z.string().max(200).nullish(),
});
export type EventInput = z.output<typeof eventInput>;
export type Origin = "agent" | "submission" | "seed" | "admin";
export interface IngestResult { index: number; title: string; action: "created" | "updated" | "rejected"; id?: string; slug?: string; publish_state?: string; errors?: string[]; warnings?: string[] }

const firstPrice = (s: string) => { const m = /\$\s*(\d+(?:\.\d{1,2})?)/.exec(s); return m ? Number(m[1]) : null; };
const findVenue = (list: VenueRow[], name: string) => list.find((v) => [v.name, ...v.aliases].some((n) => sameVenue(n, name)));

/** Rules that need more than one field. Returns the row to store, or the reasons it is refused. */
export function prepare(e: EventInput, known: VenueRow[], now: Date): { row?: Omit<NewEvent, "slug">; errors: string[]; warnings: string[] } {
  const errors: string[] = [], warnings: string[] = [];
  const venue = findVenue(known, e.venue_name);
  const lat = e.lat ?? venue?.lat ?? null, lng = e.lng ?? venue?.lng ?? null;
  // A venue name alone must not smuggle in a far-away address: the ZIP rule is waived only for the vetted venue's own address.
  const vetted = !!venue && (e.address.toLowerCase().slice(0, 8) === venue.address.toLowerCase().slice(0, 8));
  errors.push(...checkLocation({ town: e.town, address: e.address, lat, lng, knownVenue: vetted }));
  if (lat == null || lng == null) warnings.push("no coordinates: it will not appear on the map or have a drive time");

  let start = e.start_time ?? null, end = e.end_time ?? null;
  if (e.is_standing) { start = null; end = null; if (!e.hours_note) warnings.push("standing listing without hours_note"); }
  else if (!start) errors.push("start_time is required for one-time events");
  else {
    const today = dayKey(now), day = dayKey(start);
    if (e.all_day) { start = etToDate(day); end = end && dayKey(end) > day ? etToDate(dayKey(end), "23:59") : etToDate(day, "23:59"); }
    if (end && +end <= +start) errors.push("end_time is before start_time");
    if (end && +end - +start > 45 * 86400_000) errors.push("event is longer than 45 days; send it as is_standing");
    if (end ? +end <= +now : day < today) errors.push(day.slice(0, 4) < today.slice(0, 4) ? `past-year date (${day}): looks like an old listing` : `already over (${day})`);
    if (day > addDays(today, 370)) errors.push("more than a year away");
    if (!e.end_time && !e.all_day) warnings.push("no end_time");
  }
  let image = e.image_url ?? null;
  if (image && !isHostedImage(image)) { image = null; warnings.push("image_url dropped: upload the photo with /api/ingest/upload-image and send the URL it returns"); }
  if (!e.source_url) warnings.push("no source_url");
  if (e.is_free && (e.price_min ?? firstPrice(e.cost_label) ?? 0) > 0 && !/free/i.test(e.cost_label)) errors.push("is_free is true but cost_label shows a price");
  if (errors.length) return { errors, warnings };
  return {
    errors, warnings,
    row: {
      title: e.title, town: e.town, startTime: start, endTime: end, allDay: e.all_day, venueName: e.venue_name, address: e.address, lat, lng,
      setting: e.indoor_outdoor, costLabel: e.cost_label, isFree: e.is_free, priceMin: e.is_free ? 0 : e.price_min ?? firstPrice(e.cost_label),
      ageGroups: e.age_groups, categories: e.categories,
      timeWindows: e.time_windows.length ? e.time_windows : start ? deriveWindows(start, end, e.all_day) : ["flexible"],
      description: e.description, sourceUrl: e.source_url ?? null, imageUrl: image, imageCredit: e.image_credit ?? null,
      ticketStatus: e.ticket_status, status: e.status, sellOutRisk: e.sell_out_risk, registrationDeadline: e.registration_deadline ?? null,
      isStanding: e.is_standing, openDays: e.open_days, closedDates: e.closed_dates, hoursNote: e.hours_note ?? null, verifiedAt: now,
    },
  };
}
const makeSlug = (r: { title: string; startTime?: Date | null }) => `${slugify(r.title)}${r.startTime ? `-${dayKey(r.startTime)}` : ""}-${randomBytes(3).toString("hex")}`;

export async function ingest(items: unknown[], opts: { publish: boolean; origin: Origin; submitter?: { name: string; email: string }; now?: Date }): Promise<IngestResult[]> {
  const now = opts.now ?? new Date();
  const known = await db().select().from(venues);
  const results: IngestResult[] = [];
  for (const [index, raw] of items.entries()) {
    const title = typeof (raw as { title?: unknown })?.title === "string" ? (raw as { title: string }).title.slice(0, 160) : "(untitled)";
    const parsed = eventInput.safeParse(raw);
    if (!parsed.success) { results.push({ index, title, action: "rejected", errors: parsed.error.issues.map((i) => `${i.path.join(".") || "event"}: ${i.message}`) }); continue; }
    const { row, errors, warnings } = prepare(parsed.data, known, now);
    if (!row) { results.push({ index, title, action: "rejected", errors, warnings }); continue; }
    results.push({ index, title, warnings, ...(await upsert(row, opts, now)) });
  }
  return results;
}

async function upsert(row: Omit<NewEvent, "slug">, opts: { publish: boolean; origin: Origin; submitter?: { name: string; email: string } }, now: Date): Promise<Pick<IngestResult, "action" | "id" | "slug" | "publish_state" | "warnings">> {
  return db().transaction(async (tx) => {
    // One writer at a time, so two overlapping runs cannot both insert the same event.
    await tx.execute(sql`select pg_advisory_xact_lock(719512)`);
    const day = row.startTime ? dayKey(row.startTime) : null;
    const candidates = await tx.select().from(events).where(day
      ? and(eq(events.isStanding, false), gte(events.startTime, etToDate(day)), lt(events.startTime, etToDate(addDays(day, 1))))
      : eq(events.isStanding, true));
    const probe = { title: row.title, venueName: row.venueName, startTime: row.startTime ?? null, isStanding: !!row.isStanding };
    const hit = candidates.find((c) => isDuplicate(c, probe));
    if (!hit) {
      const [made] = await tx.insert(events).values({ ...row, slug: makeSlug(row), origin: opts.origin, publishState: opts.publish ? "published" : "pending",
        submitterName: opts.submitter?.name ?? null, submitterEmail: opts.submitter?.email ?? null }).returning();
      return { action: "created" as const, id: made.id, slug: made.slug, publish_state: made.publishState };
    }
    // The public form must never change something that is already listed.
    if (opts.origin === "submission") return { action: "updated" as const, id: hit.id, slug: hit.slug, publish_state: hit.publishState };
    const patch = mergePatch(hit, row);
    // A human's "rejected" sticks. A pending item goes live only when the caller auto-publishes.
    const publishState = hit.publishState === "pending" && opts.publish && hit.origin !== "submission" ? "published" : hit.publishState;
    const changedLive = hit.publishState === "published" && !opts.publish;
    await tx.update(events).set({ ...patch, publishState, needsReview: hit.needsReview || changedLive, updatedAt: now }).where(eq(events.id, hit.id));
    return { action: "updated" as const, id: hit.id, slug: hit.slug, publish_state: publishState };
  });
}
/** New facts win, except fields a human edited and photos/coordinates the new push simply left out. */
export function mergePatch(hit: EventRow, row: Omit<NewEvent, "slug">) {
  const patch: Record<string, unknown> = { ...row };
  for (const k of hit.lockedFields) delete patch[k];
  for (const k of ["imageUrl", "imageCredit", "lat", "lng", "endTime", "sourceUrl", "registrationDeadline", "hoursNote"] as const) if (patch[k] == null) delete patch[k];
  return patch as Partial<NewEvent>;
}
