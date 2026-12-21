import { adminConfigured, json, limited, safeEqual, signIn, signOut } from "@/lib/auth";

export async function POST(req: Request) {
  if (!adminConfigured()) return json({ error: "Set ADMIN_PASSWORD and SESSION_SECRET (16+ characters) on the server first." }, 503);
  if (await limited(req, "login", 10, 900)) return json({ error: "Too many tries. Wait 15 minutes." }, 429);
  const { password } = ((await req.json().catch(() => null)) ?? {}) as { password?: unknown };
  if (typeof password !== "string" || !safeEqual(password, process.env.ADMIN_PASSWORD!)) return json({ error: "Wrong password" }, 401);
  await signIn();
  return json({ ok: true });
}
export async function DELETE() { await signOut(); return json({ ok: true }); }
