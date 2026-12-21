import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { db, rateLimits } from "./db";

const COOKIE = "btown_admin";
const MAX_AGE = 60 * 60 * 24 * 14;
const sha = (s: string) => createHash("sha256").update(s).digest();
export const safeEqual = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

// Changing the password or the secret signs everyone out.
const sign = (exp: string) => createHmac("sha256", `${process.env.SESSION_SECRET}:${process.env.ADMIN_PASSWORD}`).update(exp).digest("hex");
export const adminConfigured = () => !!process.env.ADMIN_PASSWORD && (process.env.SESSION_SECRET?.length ?? 0) >= 16;

export async function isAdmin() {
  if (!adminConfigured()) return false;
  const [exp, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  return !!exp && !!sig && Number(exp) > Date.now() && safeEqual(sig, sign(exp));
}
export async function signIn() {
  const exp = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE });
}
export const signOut = async () => { (await cookies()).delete(COOKIE); };

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Returns an error response, or null when the caller holds the ingest key. */
export function requireIngestKey(req: Request): Response | null {
  const key = process.env.INGEST_API_KEY;
  if (!key) return json({ error: "INGEST_API_KEY is not configured on the server" }, 503);
  const sent = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  return sent && safeEqual(sent, key) ? null : json({ error: "Unauthorized" }, 401);
}
export const requireAdmin = async () => ((await isAdmin()) ? null : json({ error: "Unauthorized" }, 401));

const ipOf = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
/** True when the caller is over the limit. IPs are stored hashed. */
export async function limited(req: Request, bucket: string, max: number, seconds: number) {
  const key = `${bucket}:${sha(ipOf(req) + process.env.SESSION_SECRET).toString("hex").slice(0, 24)}`;
  const fresh = sql`now() + make_interval(secs => ${seconds})`;
  const [row] = await db().insert(rateLimits).values({ key, count: 1, resetAt: fresh as unknown as Date })
    .onConflictDoUpdate({ target: rateLimits.key, set: {
      count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`,
      resetAt: sql`case when ${rateLimits.resetAt} < now() then ${fresh} else ${rateLimits.resetAt} end`,
    } }).returning({ count: rateLimits.count });
  return row.count > max;
}
