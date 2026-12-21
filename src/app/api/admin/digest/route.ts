import { json, requireAdmin } from "@/lib/auth";
import { db, subscribers } from "@/lib/db";
import { mailConfigured, renderDigest, sendDigest } from "@/lib/digest";
import { listPublished } from "@/lib/repo";

export const maxDuration = 300;
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const people = await db().select({ c: subscribers.confirmedAt }).from(subscribers);
  const d = renderDigest(await listPublished(), { towns: [], ages: [], windows: [], hideLibrary: false }, "preview", new Date());
  return json({ configured: mailConfigured(), subscribers: people.filter((p) => p.c).length, subject: d.subject, html: d.html });
}
export async function POST() {
  const denied = await requireAdmin();
  if (denied) return denied;
  if (!mailConfigured()) return json({ error: "Set RESEND_API_KEY and DIGEST_FROM first." }, 503);
  return json(await sendDigest());
}
