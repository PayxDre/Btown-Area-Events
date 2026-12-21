import "./env";
import { sql } from "drizzle-orm";
import { db, venues } from "../src/lib/db";
import { ingest } from "../src/lib/ingest";
import { seedEvents, seedReview, seedStanding, seedVenues } from "./seed-data";

/** Safe to run again: venues and events are matched, not duplicated, and edits made in /admin are kept. */
async function main() {
  // On deploys, seed only a brand-new database, so old seed facts never replace newer ones from the scout.
  if (process.argv.includes("--if-empty") && (await db().select({ id: venues.id }).from(venues).limit(1)).length) { console.log("Already seeded."); process.exit(0); }
  await db().insert(venues).values(seedVenues).onConflictDoUpdate({ target: venues.slug, set: { name: sql`excluded.name`, aliases: sql`excluded.aliases`, address: sql`excluded.address`, lat: sql`coalesce(excluded.lat, ${venues.lat})`, lng: sql`coalesce(excluded.lng, ${venues.lng})`, website: sql`excluded.website` } });
  const live = await ingest([...seedStanding, ...seedEvents], { publish: true, origin: "seed" });
  const review = await ingest(seedReview, { publish: false, origin: "seed" });
  for (const r of [...live, ...review]) console.log(`${r.action.padEnd(8)} ${(r.publish_state ?? "").padEnd(9)} ${r.title}${r.errors ? ` — ${r.errors.join("; ")}` : ""}`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
