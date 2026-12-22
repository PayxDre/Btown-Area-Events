import { describe, expect, it } from "vitest";
import { buildIcs } from "../src/lib/calendar";
import { isDuplicate, sameVenue, titleSimilarity } from "../src/lib/dedupe";
import { DEFAULTS, activeDays, openOn, comingUp, parseFilters, quickPicks, runFilters, toQuery } from "../src/lib/filters";
import { checkLocation, mapsUrl } from "../src/lib/geo";
import { applyEvents, eventInput, mergePatch, prepare, prune, type StoredEvent as Stored } from "../src/lib/ingest";
import { deriveWindows, etToDate, lastDay, parseTime, resolveRange } from "../src/lib/time";
import type { StoredEvent as EventRow, VenueRow } from "../src/lib/ingest";
import type { EventView } from "../src/lib/types";

const at = (s: string) => parseTime(s)!;
const ev = (p: Partial<EventView>): EventView => ({ id: p.title ?? "x", slug: "x", title: "X", town: "boyertown", startTime: at("2026-12-26T10:00").toISOString(), endTime: null, allDay: false, venueName: "V", address: "1 A St, Boyertown, PA 19512", lat: null, lng: null, setting: "indoor", costLabel: "$5", isFree: false, priceMin: 5, ageGroups: ["all-ages"], categories: ["crafts"], timeWindows: ["morning"], description: "d", sourceUrl: null, imageUrl: null, imageCredit: null, ticketStatus: "walk_in", status: "confirmed", sellOutRisk: false, registrationDeadline: null, isStanding: false, openDays: [], closedDates: [], hoursNote: null, editorsPick: false, verifiedAt: null, ...p });
const monday = at("2026-12-21T17:00");

describe("Eastern time", () => {
  it("handles winter, summer and naive input", () => {
    expect(at("2026-12-26T10:00").toISOString()).toBe("2026-12-26T15:00:00.000Z");
    expect(at("2026-07-04T10:00").toISOString()).toBe("2026-07-04T14:00:00.000Z");
    expect(at("2026-12-26T10:00-05:00").toISOString()).toBe("2026-12-26T15:00:00.000Z");
    expect(etToDate("2027-03-14", "12:00").toISOString()).toBe("2027-03-14T16:00:00.000Z");
    expect(etToDate("2026-11-01", "12:00").toISOString()).toBe("2026-11-01T17:00:00.000Z");
    expect(parseTime("2026-02-30T10:00")).toBeNull();
    expect(parseTime("next Friday")).toBeNull();
  });
  it("resolves weekends", () => {
    expect(resolveRange("weekend", monday)).toEqual({ from: "2026-12-25", to: "2026-12-27" });
    expect(resolveRange("next-weekend", monday)).toEqual({ from: "2027-01-01", to: "2027-01-03" });
    expect(resolveRange("week", monday)).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    const sat = at("2026-12-26T09:00");
    expect(resolveRange("weekend", sat)).toEqual({ from: "2026-12-26", to: "2026-12-27" });
    expect(resolveRange("next-weekend", sat)).toEqual({ from: "2027-01-01", to: "2027-01-03" });
    const sunNight = at("2026-12-27T23:30");
    expect(resolveRange("weekend", sunNight)).toEqual({ from: "2026-12-27", to: "2026-12-27" });
  });
  it("derives nap windows and late nights", () => {
    expect(deriveWindows(at("2026-12-26T10:00"), at("2026-12-26T11:30"), false)).toEqual(["morning"]);
    expect(deriveWindows(at("2026-12-26T12:00"), at("2026-12-26T16:00"), false)).toEqual(["morning", "early-afternoon", "late-afternoon"]);
    expect(deriveWindows(at("2026-12-26T19:00"), null, false)).toEqual(["evening"]);
    expect(lastDay(at("2026-12-31T19:00").toISOString(), at("2027-01-01T01:00").toISOString())).toBe("2026-12-31");
  });
});

describe("geographic guardrails", () => {
  const ok = (address: string, extra = {}) => checkLocation({ town: "boyertown", address, ...extra });
  it("accepts local streets named after other cities", () => {
    expect(ok("128 E Philadelphia Ave, Boyertown, PA 19512")).toEqual([]);
    expect(ok("200 S Reading Ave, Boyertown, PA 19512")).toEqual([]);
    expect(ok("12345 Swamp Pike, Gilbertsville, PA")).toEqual([]);
  });
  it("rejects outside places", () => {
    for (const a of ["1 Penn St, Reading, PA 19601", "1 Main St, Collegeville, PA 19426", "1 Main St, Royersford, PA", "1 Broad St, Philadelphia, PA 19102", "1 W Main St, Norristown, PA"]) expect(ok(a), a).not.toEqual([]);
    expect(ok("1 Main St, Pottstown, PA 19464", { lat: 40.3356, lng: -75.9269 })).not.toEqual([]); // Reading coordinates
    expect(ok("somewhere")).not.toEqual([]);
    expect(checkLocation({ town: "reading", address: "1 A St, Pottstown, PA 19464" })).not.toEqual([]);
  });
  it("builds Google Maps links", () => expect(mapsUrl("Sly Fox", "331 Circle of Progress Dr")).toBe("https://www.google.com/maps/search/?api=1&query=Sly+Fox+331+Circle+of+Progress+Dr"));
});

describe("dedupe", () => {
  const d = (title: string, venueName: string, t: string) => ({ title, venueName, startTime: at(t), isStanding: false });
  it("matches the same event worded differently", () => {
    expect(sameVenue("Carousel at Pottstown", "The Carousel at Pottstown")).toBe(true);
    expect(isDuplicate(d("Pancake Breakfast", "Norco Fire Co.", "2027-01-10T08:00"), d("Norco Fire Company Pancake Breakfast 2027", "Norco Fire Company", "2027-01-10T08:00"))).toBe(true);
    expect(titleSimilarity("Bear Drop", "Boyertown Bear Drop")).toBeGreaterThan(0.7);
  });
  it("does not merge two things that only share the park's name", () => {
    const s = (title: string, venueName: string) => ({ title, venueName, startTime: null, isStanding: true });
    expect(isDuplicate(s("Playground at Boyertown Community Park", "Boyertown Community Park"), s("StoryWalk at Boyertown Park", "Boyertown Community Park"))).toBe(false);
    expect(isDuplicate(s("Memorial Park", "Memorial Park"), s("Memorial Park", "Pottstown Memorial Park"))).toBe(true);
  });
  it("keeps separate showings and events apart", () => {
    expect(isDuplicate(d("Santa Train", "Colebrookdale Railroad", "2026-12-23T13:00"), d("Santa Train", "Colebrookdale Railroad", "2026-12-23T16:00"))).toBe(false);
    expect(isDuplicate(d("New Year's Eve Matinee at SunnyBrook", "SunnyBrook Ballroom", "2026-12-31T13:00"), d("New Year's Eve with The Uptown Band", "SunnyBrook Ballroom", "2026-12-31T19:00"))).toBe(false);
    expect(isDuplicate(d("Toddler Storytime", "Library", "2027-01-05T10:00"), d("Adult Book Club", "Library", "2027-01-05T10:00"))).toBe(false);
  });
});

describe("ingest rules", () => {
  const good = { title: "Pancake Breakfast", town: "Pottstown", start_time: "2027-01-10T08:00", end_time: "2027-01-10T11:00", venue_name: "Norco Fire Co.", address: "144 W Schuylkill Rd, Pottstown, PA 19465", indoor_outdoor: "Indoor", cost_label: "$10 adults", is_free: false, age_groups: ["all-ages"], categories: ["fire-company"], description: "Walk-in breakfast at the fire hall.", source_url: "https://www.facebook.com/events/1", ticket_status: "walk-in" };
  const norco = [{ name: "Norco Fire Company", aliases: ["Norco Fire Co."], address: "144 W Schuylkill Rd, Pottstown, PA 19465", lat: 40.23, lng: -75.65 }] as unknown as VenueRow[];
  const run = (p: object, known = norco) => { const x = eventInput.safeParse({ ...good, ...p }); return x.success ? prepare(x.data, known, monday) : { errors: x.error.issues.map((i) => i.message), warnings: [], row: undefined }; };
  it("takes a vetted border venue and fills its coordinates", () => { const r = run({}); expect(r.errors).toEqual([]); expect(r.row).toMatchObject({ lat: 40.23, priceMin: 10, timeWindows: ["morning"], ticketStatus: "walk_in" }); });
  it("does not let a vetted name carry another address", () => expect(run({ address: "9 Elm St, Phoenixville, PA 19460" }).errors).not.toEqual([]));
  it("rejects old, Yelp and malformed data", () => {
    expect(run({ start_time: "2025-12-31T10:00", end_time: "2025-12-31T12:00" }).errors[0]).toMatch(/past-year/);
    expect(run({ start_time: "2026-12-20T10:00", end_time: "2026-12-20T12:00" }).errors[0]).toMatch(/already over/);
    expect(run({ source_url: "https://www.yelp.com/biz/x" }).errors).not.toEqual([]);
    expect(run({ source_url: "javascript:alert(1)" }).errors).not.toEqual([]);
    expect(run({ categories: ["nonsense"] }).errors).not.toEqual([]);
    expect(run({ is_free: true }).errors).not.toEqual([]);
    expect(run({ end_time: "2027-01-10T07:00" }).errors).not.toEqual([]);
  });
  it("drops hotlinked photos", () => { const r = run({ image_url: "https://scontent.fbcdn.net/x.jpg" }); expect(r.row?.imageUrl).toBeNull(); expect(r.warnings.join()).toMatch(/add-photo/); });
  it("adds once, updates on repeat, and keeps owner decisions", () => {
    const store: Stored[] = [], go = (p = {}, publish = true) => applyEvents(store, norco, [{ ...good, ...p }], { publish, now: monday })[0];
    expect(go({}, false)).toMatchObject({ action: "created", publish_state: "pending" });
    expect(go({ title: "Norco Pancake Breakfast", cost_label: "$12 adults" })).toMatchObject({ action: "updated", publish_state: "published" });
    expect(store).toHaveLength(1); expect(store[0].costLabel).toBe("$12 adults");
    store[0].publishState = "rejected";
    expect(go()).toMatchObject({ action: "updated", publish_state: "rejected" });
    expect(go({ town: "reading" }).action).toBe("rejected"); expect(store).toHaveLength(1);
    expect(prune(store, at("2027-01-20T10:00"))).toHaveLength(1); expect(prune(store, at("2027-02-01T10:00"))).toHaveLength(0);
  });
  it("never overwrites a human edit or erases a photo", () => {
    const patch = mergePatch({ lockedFields: ["title"], imageUrl: "a" } as unknown as EventRow, { ...run({}).row!, title: "Changed" });
    expect(patch).not.toHaveProperty("title"); expect(patch).not.toHaveProperty("imageUrl"); expect(patch.costLabel).toBe("$10 adults");
  });
});

describe("filters", () => {
  const story = ev({ title: "Storytime", categories: ["library"], isFree: true, priceMin: 0, ageGroups: ["toddlers"] });
  const train = ev({ title: "Train", categories: ["trains-rides"], priceMin: 25, ticketStatus: "advance_required", town: "boyertown", lat: 40.33, lng: -75.63 });
  const date = ev({ title: "Jazz", town: "pottstown", ageGroups: ["adults"], startTime: at("2026-12-26T19:00").toISOString(), timeWindows: ["evening"], priceMin: 20, ticketStatus: "available" });
  const museum = ev({ title: "Museum", isStanding: true, startTime: null, openDays: [5, 6], closedDates: ["2026-12-25"] });
  const all = [story, train, date, museum];
  const names = (p: object, m = {}) => runFilters(all, { ...DEFAULTS, ...p }, m, monday).special.map((e) => e.title);
  it("combines", () => {
    expect(names({})).toEqual(["Storytime", "Train", "Jazz"]);
    expect(names({ xcats: ["library"] })).toEqual(["Train", "Jazz"]);
    expect(names({ towns: ["pottstown"], windows: ["evening"] })).toEqual(["Jazz"]);
    expect(names({ ages: ["toddlers"] })).toEqual(["Storytime", "Train"]); // all-ages counts for kids
    expect(names({ ages: ["adults"] })).toEqual(["Jazz"]);
    expect(names({ costs: ["free", "under15"] })).toEqual(["Storytime"]);
    expect(names({ rainy: true })).toEqual(["Storytime", "Jazz"]);
    expect(names({ maxDrive: 5 }, { "40.3300,-75.6300": { miles: 6, minutes: 12 } })).toEqual(["Storytime", "Jazz"]);
    expect(names({ q: "jazz" })).toEqual(["Jazz"]);
    expect(names({ date: "today" })).toEqual([]);
  });
  it("surfaces standing picks on quiet weekends and respects closed days", () => {
    expect(runFilters(all, DEFAULTS, {}, monday).standing.map((e) => e.title)).toEqual(["Museum"]);
    expect(activeDays(museum, { from: "2026-12-25", to: "2026-12-27" })).toEqual(["2026-12-26"]);
    expect(openOn(museum, { from: "2026-12-25", to: "2026-12-27" })).toBe("Open Sat only");
    expect(runFilters(all, { ...DEFAULTS, standing: "off" }, {}, monday).standing).toEqual([]);
    expect(runFilters([1, 2, 3, 4].map((i) => ev({ title: `E${i}` })).concat(museum), DEFAULTS, {}, monday).standing).toEqual([]);
  });
  it("round-trips through the URL, including against a preset", () => {
    const f = { ...DEFAULTS, towns: ["pottstown"], xcats: ["library"], date: "2026-12-26..2027-01-02", rainy: true, maxDrive: 10, origin: "19464", q: "a & b", standing: "on" as const };
    expect(parseFilters(Object.fromEntries(new URLSearchParams(toQuery(f))))).toEqual(f);
    const base = { ...DEFAULTS, towns: ["boyertown"], rainy: true };
    const cleared = { ...base, towns: [], rainy: false };
    expect(parseFilters(Object.fromEntries(new URLSearchParams(toQuery(cleared, base))), base)).toEqual(cleared);
    expect(toQuery(DEFAULTS)).toBe("");
    expect(parseFilters({ town: "reading,pottstown", from: "abc", within: "-4" })).toEqual({ ...DEFAULTS, towns: ["pottstown"] });
  });
  it("picks distinct highlights and finds things to book", () => {
    const r = runFilters(all, DEFAULTS, {}, monday);
    const p = quickPicks(r, {});
    expect(new Set(p.map((x) => x.event.id)).size).toBe(p.length);
    const nye = ev({ title: "NYE", startTime: at("2026-12-31T19:00").toISOString(), ticketStatus: "advance_required" });
    const far = ev({ title: "Far", startTime: at("2027-02-20T19:00").toISOString() });
    expect(comingUp([nye, far, story], DEFAULTS, {}, monday).map((e) => e.title)).toEqual(["NYE"]);
  });
});

it("writes valid calendar files", () => {
  const e = ev({ title: "Beer, wine; & song", description: "Long description ".repeat(12) + "é".repeat(60) });
  const ics = buildIcs([{ event: e, start: new Date(e.startTime!), end: at("2026-12-26T12:00") }], "https://x.test");
  expect(ics).toContain("SUMMARY:Beer\\, wine\\; & song\r\n");
  expect(ics).toContain("DTSTART:20261226T150000Z");
  expect(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
  expect(ics.replace(/\r\n /g, "")).toContain("é".repeat(60));
});
