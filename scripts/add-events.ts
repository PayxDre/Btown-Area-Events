/**
 * npx tsx scripts/add-events.ts <file.json> [--hold] [--dry-run]
 * Checks a JSON array of events, merges it into data/events.json, and refreshes drive times.
 * --hold keeps new items off the site until a later run sends them without it. No file: just tidy up.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { TOWNS } from "../src/lib/constants";
import { legKey, matrix, type DriveData, type Pt } from "../src/lib/drive";
import { applyEvents, prune, type StoredEvent, type VenueRow } from "../src/lib/ingest";
import { coordKey } from "../src/lib/types";

const read = <T>(f: string) => JSON.parse(readFileSync(f, "utf8")) as T;
const save = (f: string, v: unknown) => writeFileSync(f, JSON.stringify(v, null, 1) + "\n");

async function refreshDrive(events: StoredEvent[]) {
  const spots = new Map<string, Pt>();
  for (const e of events) if (e.lat != null && e.lng != null) spots.set(coordKey(e.lat, e.lng), { lat: e.lat, lng: e.lng });
  const have = read<DriveData>("data/drive-times.json");
  if ([...spots.keys()].every((k) => TOWNS.every((t) => have.from[t.zip]?.[k]))) return;
  const pts = [...spots.values()];
  const rows = await matrix([...TOWNS, ...pts], pts);
  const next: DriveData = { from: {}, legs: {} };
  rows.forEach((row, i) => row.forEach((d, j) => {
    if (!d) return;
    if (i < TOWNS.length) (next.from[TOWNS[i].zip] ??= {})[coordKey(pts[j].lat, pts[j].lng)] = d;
    else if (i - TOWNS.length !== j) next.legs[legKey(pts[i - TOWNS.length], pts[j])] = d;
  }));
  save("data/drive-times.json", next);
  console.log(`drive times: ${pts.length} places`);
}

async function main() {
  const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const has = (f: string) => process.argv.includes(f);
  const now = new Date(), store = read<StoredEvent[]>("data/events.json");
  const items = file ? read<unknown>(file) : [];
  if (!Array.isArray(items)) throw new Error("The file must hold a JSON array");
  const results = applyEvents(store, read<VenueRow[]>("data/venues.json"), items, { publish: !has("--hold"), now });
  for (const r of results) console.log(`${r.action.padEnd(8)} ${r.publish_state ?? ""} ${r.title}${[...(r.errors ?? []), ...(r.warnings ?? [])].map((m) => `\n         - ${m}`).join("")}`);
  const n = (a: string) => results.filter((r) => r.action === a).length;
  console.log(`created ${n("created")}, updated ${n("updated")}, rejected ${n("rejected")}`);
  if (has("--dry-run")) return;
  const kept = prune(store, now).sort((a, b) => Number(b.isStanding) - Number(a.isStanding) || (a.startTime ?? "").localeCompare(b.startTime ?? "") || a.title.localeCompare(b.title));
  save("data/events.json", kept);
  await refreshDrive(kept);
  if (n("rejected")) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exit(1); });
