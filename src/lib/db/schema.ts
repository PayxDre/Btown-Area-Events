import { boolean, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

const ts = (n: string) => timestamp(n, { withTimezone: true });
// RLS is on for every table with no policies: on Supabase that keeps the public
// REST API out (subscriber emails live here). The app connects as the owner.

export const venues = pgTable("venues", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  aliases: text("aliases").array().notNull().default([]),
  town: text("town").notNull(),
  address: text("address").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  website: text("website"),
}).enableRLS();

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  town: text("town").notNull(),
  startTime: ts("start_time"),
  endTime: ts("end_time"),
  allDay: boolean("all_day").notNull().default(false),
  venueName: text("venue_name").notNull(),
  address: text("address").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  setting: text("indoor_outdoor").notNull(),
  costLabel: text("cost_label").notNull(),
  isFree: boolean("is_free").notNull().default(false),
  priceMin: doublePrecision("price_min"),
  ageGroups: text("age_groups").array().notNull().default([]),
  categories: text("categories").array().notNull().default([]),
  timeWindows: text("time_windows").array().notNull().default([]),
  description: text("description").notNull(),
  sourceUrl: text("source_url"),
  imageUrl: text("image_url"),
  imageCredit: text("image_credit"),
  ticketStatus: text("ticket_status").notNull().default("walk_in"),
  status: text("status").notNull().default("confirmed"),
  sellOutRisk: boolean("sell_out_risk").notNull().default(false),
  registrationDeadline: ts("registration_deadline"),
  isStanding: boolean("is_standing").notNull().default(false),
  openDays: integer("open_days").array().notNull().default([]),
  closedDates: text("closed_dates").array().notNull().default([]),
  hoursNote: text("hours_note"),
  editorsPick: boolean("editors_pick").notNull().default(false),
  publishState: text("publish_state").notNull().default("pending"), // pending | published | rejected
  needsReview: boolean("needs_review").notNull().default(false),
  origin: text("origin").notNull().default("agent"), // agent | submission | seed | admin
  submitterName: text("submitter_name"),
  submitterEmail: text("submitter_email"),
  /** Fields a human changed in /admin. Later ingests never overwrite these. */
  lockedFields: text("locked_fields").array().notNull().default([]),
  verifiedAt: ts("verified_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index("events_state_start").on(t.publishState, t.startTime), index("events_standing").on(t.isStanding)]).enableRLS();

export const driveTimeCache = pgTable("drive_time_cache", {
  origin: text("origin").notNull(), // ZIP, or "lat,lng" for itinerary legs
  dest: text("dest").notNull(),
  miles: doublePrecision("miles").notNull(),
  minutes: integer("minutes").notNull(),
  fetchedAt: ts("fetched_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.origin, t.dest] })]).enableRLS();

export const zipOrigins = pgTable("zip_origins", {
  zip: text("zip").primaryKey(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
}).enableRLS();

export const subscribers = pgTable("subscribers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  prefs: jsonb("prefs").$type<DigestPrefs>().notNull(),
  /** Set by a repeat sign-up; applied only when the address owner confirms. */
  pendingPrefs: jsonb("pending_prefs").$type<DigestPrefs>(),
  token: uuid("token").notNull().unique().defaultRandom(),
  confirmedAt: ts("confirmed_at"),
  lastDigest: text("last_digest"), // Friday's date of the last weekend sent
  createdAt: ts("created_at").notNull().defaultNow(),
}).enableRLS();

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: ts("reset_at").notNull(),
}).enableRLS();

export interface DigestPrefs { towns: string[]; ages: string[]; windows: string[]; hideLibrary: boolean }
export type EventRow = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
export type VenueRow = typeof venues.$inferSelect;
