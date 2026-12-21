import { eq } from "drizzle-orm";
import { json } from "@/lib/auth";
import { db, subscribers } from "@/lib/db";

/** One-click unsubscribe (RFC 8058), also used by the button on /digest. */
export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(token)) return json({ error: "Bad link" }, 400);
  await db().delete(subscribers).where(eq(subscribers.token, token));
  return json({ ok: true });
}
