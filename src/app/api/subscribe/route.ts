import { z } from "zod";
import { json, limited } from "@/lib/auth";
import { AGE_GROUPS, TIME_WINDOWS, TOWN_IDS, ids } from "@/lib/constants";
import { db, subscribers } from "@/lib/db";
import { mailConfigured, sendConfirm } from "@/lib/digest";

const input = z.object({ email: z.email().max(200).transform((e) => e.toLowerCase()), prefs: z.object({ towns: z.array(z.enum(TOWN_IDS)), ages: z.array(z.enum(ids(AGE_GROUPS))), windows: z.array(z.enum(ids(TIME_WINDOWS))), hideLibrary: z.boolean() }) });
export async function POST(req: Request) {
  if (!mailConfigured()) return json({ error: "Email sign-up isn't switched on yet." }, 503);
  const p = input.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Enter a valid email address." }, 400);
  if (await limited(req, "subscribe", 5, 3600)) return json({ error: "Too many tries. Try again in an hour." }, 429);
  // A repeat sign-up only parks the new preferences, so a stranger can't change or pause someone's email.
  const [s] = await db().insert(subscribers).values(p.data).onConflictDoUpdate({ target: subscribers.email, set: { pendingPrefs: p.data.prefs } }).returning();
  try { await sendConfirm(s.email, s.token); } catch (e) { console.error(e); return json({ error: "We couldn't send the confirmation email. Try again later." }, 502); }
  return json({ ok: true });
}
