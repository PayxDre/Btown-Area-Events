import { AGE_GROUPS, CATEGORIES, COSTS, DATE_PRESETS, SETTINGS, TIME_WINDOWS, TOWN_IDS, ids } from "./constants";
import { DAY_NAMES, daysIn, dayKey, dow, isCustomRange, lastDay, resolveRange, type Range } from "./time";
import { driveFor, type DriveMap, type EventView } from "./types";

export interface Filters {
  towns: string[]; date: string; windows: string[]; ages: string[]; settings: string[]; costs: string[];
  cats: string[]; xcats: string[]; rainy: boolean; origin: string; maxDrive: number;
  special: boolean; standing: "auto" | "on" | "off"; q: string; sort: "time" | "drive"; view: "list" | "map";
}
export const DEFAULTS: Filters = {
  towns: [], date: "weekend", windows: [], ages: [], settings: [], costs: [], cats: [], xcats: [], rainy: false,
  origin: "19525", maxDrive: 0, special: true, standing: "auto", q: "", sort: "time", view: "list",
};

const LISTS = {
  towns: ["town", TOWN_IDS as readonly string[]], windows: ["time", ids(TIME_WINDOWS)], ages: ["age", ids(AGE_GROUPS)],
  settings: ["setting", ids(SETTINGS)], costs: ["cost", ids(COSTS)], cats: ["cat", ids(CATEGORIES)], xcats: ["hide", ids(CATEGORIES)],
} as const satisfies Partial<Record<keyof Filters, readonly [string, readonly string[]]>>;
type ListKey = keyof typeof LISTS;
const LIST_KEYS = Object.keys(LISTS) as ListKey[];
const PARAMS = [...LIST_KEYS.map((k) => LISTS[k][0] as string), "date", "rainy", "from", "within", "special", "standing", "q", "sort", "view"];

type Params = Record<string, string | string[] | undefined>;
export const hasFilterParams = (p: Params) => PARAMS.some((k) => p[k] !== undefined);

export function parseFilters(p: Params, base: Filters = DEFAULTS): Filters {
  const get = (k: string) => { const v = p[k]; return Array.isArray(v) ? v[0] : v; };
  const f: Filters = { ...base };
  for (const k of LIST_KEYS) {
    const v = get(LISTS[k][0]);
    if (v !== undefined) f[k] = v.split(",").filter((x) => (LISTS[k][1] as readonly string[]).includes(x));
  }
  const date = get("date");
  if (date && (isCustomRange(date) || DATE_PRESETS.some((d) => d.id === date))) f.date = date;
  const flag = (k: string, cur: boolean) => { const v = get(k); return v === "1" ? true : v === "0" ? false : cur; };
  f.rainy = flag("rainy", f.rainy);
  f.special = flag("special", f.special);
  const from = get("from"); if (from && /^\d{5}$/.test(from)) f.origin = from;
  const within = Number(get("within")); if (get("within") && within >= 0 && within <= 120) f.maxDrive = within;
  const st = get("standing"); if (st === "auto" || st === "on" || st === "off") f.standing = st;
  const q = get("q"); if (q !== undefined) f.q = q.slice(0, 100);
  const sort = get("sort"); if (sort === "time" || sort === "drive") f.sort = sort;
  const view = get("view"); if (view === "list" || view === "map") f.view = view;
  return f;
}
/** Only what differs from the page's preset, so shared links stay short. */
export function toQuery(f: Filters, base: Filters = DEFAULTS): string {
  const p: string[] = [];
  const add = (k: string, v: string) => p.push(`${k}=${encodeURIComponent(v).replace(/%2C/g, ",")}`);
  for (const k of LIST_KEYS) if (f[k].join() !== base[k].join()) add(LISTS[k][0], f[k].join(",") || "all");
  if (f.date !== base.date) add("date", f.date);
  if (f.rainy !== base.rainy) add("rainy", f.rainy ? "1" : "0");
  if (f.origin !== base.origin) add("from", f.origin);
  if (f.maxDrive !== base.maxDrive) add("within", String(f.maxDrive));
  if (f.special !== base.special) add("special", f.special ? "1" : "0");
  if (f.standing !== base.standing) add("standing", f.standing);
  if (f.q !== base.q) add("q", f.q);
  if (f.sort !== base.sort) add("sort", f.sort);
  if (f.view !== base.view) add("view", f.view);
  return p.join("&");
}

const KID_AGES = new Set(["toddlers", "preschool", "elementary", "tweens-teens"]);
const any = (want: string[], have: string[]) => want.length === 0 || want.some((w) => have.includes(w));

export function matchesCost(e: EventView, c: string) {
  switch (c) {
    case "free": return e.isFree;
    case "under15": return e.isFree || (e.priceMin != null && e.priceMin < 15);
    case "paid": return !e.isFree;
    case "walk-in": return e.ticketStatus === "walk_in";
    case "advance": return e.ticketStatus === "advance_required" || e.ticketStatus === "limited";
    case "sell-out": return e.sellOutRisk || e.ticketStatus === "limited";
    default: return true;
  }
}
/** Everything except the date and the special/standing switch. */
export function matchesAttributes(e: EventView, f: Filters, drive: DriveMap): boolean {
  if (!any(f.towns, [e.town])) return false;
  if (!any(f.windows, e.timeWindows)) return false;
  if (!any(f.ages, e.ageGroups) && !(e.ageGroups.includes("all-ages") && f.ages.some((a) => KID_AGES.has(a)))) return false;
  if (!any(f.settings, [e.setting])) return false;
  // Price choices widen each other (free OR under $15); ticketing choices are a separate question.
  const price = f.costs.filter((c) => ["free", "under15", "paid"].includes(c));
  const ticket = f.costs.filter((c) => !price.includes(c));
  if (price.length && !price.some((c) => matchesCost(e, c))) return false;
  if (ticket.length && !ticket.some((c) => matchesCost(e, c))) return false;
  if (!any(f.cats, e.categories)) return false;
  if (f.xcats.some((c) => e.categories.includes(c))) return false;
  if (f.rainy && !(e.setting === "indoor" && ["walk_in", "available", "limited"].includes(e.ticketStatus) && !isOff(e))) return false;
  if (f.maxDrive) {
    const d = driveFor(e, drive); // unknown drive times stay visible, labelled as unknown
    if (d && d.minutes > f.maxDrive) return false;
  }
  if (f.q.trim()) {
    const hay = `${e.title} ${e.venueName} ${e.address} ${e.description} ${e.town} ${e.categories.join(" ")}`.toLowerCase();
    if (!f.q.toLowerCase().trim().split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}
export const isOff = (e: EventView) => ["sold_out", "weather_postponed", "cancelled"].includes(e.status) || e.ticketStatus === "sold_out";
export const isOver = (e: EventView, now: Date) => {
  if (!e.startTime) return false;
  if (e.allDay && !e.endTime) return dayKey(e.startTime) < dayKey(now);
  return +new Date(e.endTime ?? +new Date(e.startTime) + 2 * 3600_000) <= +now;
};
/** Days in the range on which the listing is on. */
export function activeDays(e: EventView, r: Range): string[] {
  if (e.isStanding) return daysIn(r).filter((d) => (e.openDays.length === 0 || e.openDays.includes(dow(d))) && !e.closedDates.includes(d));
  if (!e.startTime) return [];
  const from = dayKey(e.startTime), to = lastDay(e.startTime, e.endTime);
  if (to < r.from || from > r.to) return [];
  return daysIn({ from: from > r.from ? from : r.from, to: to < r.to ? to : r.to });
}
/** "Open Sat and Sun" when a standing spot is closed for part of the days being viewed (holidays included). */
export function openOn(e: EventView, r: Range): string | null {
  if (!e.isStanding) return null;
  const all = daysIn(r), open = activeDays(e, r);
  if (all.length > 7 || open.length === all.length || !open.length) return null;
  const n = open.map((d) => DAY_NAMES[dow(d)]);
  return `Open ${n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n.at(-1)}` : `${n[0]} only`}${all.length > 3 ? " this week" : ""}`;
}
export const QUIET_THRESHOLD = 4;

export interface Results { range: Range; days: { day: string; events: EventView[] }[]; special: EventView[]; standing: EventView[]; standingAuto: boolean }
export function runFilters(all: EventView[], f: Filters, drive: DriveMap, now: Date): Results {
  const range = resolveRange(f.date, now);
  const mins = (e: EventView) => driveFor(e, drive)?.minutes ?? 999;
  const byTime = (a: EventView, b: EventView) => (a.startTime ?? "").localeCompare(b.startTime ?? "");
  const cmp = f.sort === "drive" ? (a: EventView, b: EventView) => mins(a) - mins(b) || byTime(a, b) : (a: EventView, b: EventView) => byTime(a, b) || mins(a) - mins(b);
  const pool = all.filter((e) => matchesAttributes(e, f, drive) && !isOver(e, now));
  const special = f.special ? pool.filter((e) => !e.isStanding && activeDays(e, range).length).sort(cmp) : [];
  const standingAuto = f.standing === "auto" && special.length < QUIET_THRESHOLD;
  const standing = f.standing === "on" || standingAuto
    ? pool.filter((e) => e.isStanding && activeDays(e, range).length).sort((a, b) => Number(b.editorsPick) - Number(a.editorsPick) || mins(a) - mins(b) || a.title.localeCompare(b.title)) : [];
  const groups = new Map<string, EventView[]>();
  for (const e of special) { const d = activeDays(e, range)[0]; groups.set(d, [...(groups.get(d) ?? []), e]); }
  return { range, special, standing, standingAuto, days: [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([day, events]) => ({ day, events })) };
}

export interface Pick { label: string; event: EventView }
export function quickPicks(r: Results, drive: DriveMap): Pick[] {
  // Editor's picks lead, then details we have confirmed, then one-time events before standing ones.
  const rank = (e: EventView) => (e.editorsPick ? 0 : 4) + (e.status === "confirmed" ? 0 : 2) + (e.isStanding ? 1 : 0);
  const pool = [...r.special, ...r.standing].filter((e) => !isOff(e)).sort((a, b) => rank(a) - rank(b));
  const used = new Set<string>(); const out: Pick[] = [];
  const take = (label: string, e?: EventView) => { if (e && !used.has(e.id)) { used.add(e.id); out.push({ label, event: e }); } };
  const free = (test: (e: EventView) => boolean) => pool.find((e) => !used.has(e.id) && test(e));
  take("Top Toddler Pick", free((e) => e.ageGroups.includes("toddlers")) ?? free((e) => e.ageGroups.includes("all-ages")));
  take("Best Free Pick", free((e) => e.isFree));
  take("Closest Hop", pool.filter((e) => !used.has(e.id) && driveFor(e, drive)).sort((a, b) => driveFor(a, drive)!.minutes - driveFor(b, drive)!.minutes)[0]);
  take("Best Indoor Backup", free((e) => e.setting === "indoor" && ["walk_in", "available", "limited"].includes(e.ticketStatus)));
  return out;
}
/** Things to book now: 1 to 4 weeks out, selling out or with a deadline. */
export function comingUp(all: EventView[], f: Filters, drive: DriveMap, now: Date): EventView[] {
  const week = +now + 6 * 86400_000, month = +now + 29 * 86400_000;
  const when = (e: EventView) => +new Date(e.registrationDeadline ?? e.startTime!);
  return all.filter((e) => {
    if (e.isStanding || !e.startTime || isOff(e) || !matchesAttributes(e, { ...f, rainy: false }, drive)) return false;
    const s = +new Date(e.startTime);
    if (e.registrationDeadline && +new Date(e.registrationDeadline) < +now) return false;
    return s >= week && s <= month;
  }).sort((a, b) => Number(needsBooking(b)) - Number(needsBooking(a)) || when(a) - when(b)).slice(0, 12);
}
export const needsBooking = (e: EventView) => e.sellOutRisk || !!e.registrationDeadline || ["advance_required", "limited"].includes(e.ticketStatus);
export const activeCount = (f: Filters) =>
  f.windows.length + f.ages.length + f.settings.length + f.costs.length + f.cats.length + f.xcats.length + (f.rainy ? 1 : 0) + (f.maxDrive ? 1 : 0) + (f.standing !== "auto" ? 1 : 0) + (f.special ? 0 : 1);
