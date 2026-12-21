import { eq, sql } from "drizzle-orm";
import { json } from "@/lib/auth";
import { db, subscribers } from "@/lib/db";

export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(token)) return json({ error: "Bad link" }, 400);
  const rows = await db().update(subscribers).set({ confirmedAt: new Date(), prefs: sql`coalesce(${subscribers.pendingPrefs}, ${subscribers.prefs})`, pendingPrefs: null }).where(eq(subscribers.token, token)).returning({ id: subscribers.id });
  return rows.length ? json({ ok: true }) : json({ error: "This link has expired. Sign up again." }, 404);
}
