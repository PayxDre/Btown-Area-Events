import { eq } from "drizzle-orm";
import { z } from "zod";
import { json, requireAdmin } from "@/lib/auth";
import { db, events, venues, type NewEvent } from "@/lib/db";
import { eventInput, prepare } from "@/lib/ingest";

const quick = z.object({ publish_state: z.enum(["pending", "published", "rejected"]).optional(), editors_pick: z.boolean().optional(), event: z.unknown().optional() });
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return json({ error: "Not found" }, 404);
  const p = quick.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Bad request" }, 400);
  const [cur] = await db().select().from(events).where(eq(events.id, id));
  if (!cur) return json({ error: "Not found" }, 404);
  const set: Partial<NewEvent> = { updatedAt: new Date() };
  if (p.data.publish_state) { set.publishState = p.data.publish_state; set.needsReview = false; }
  if (p.data.editors_pick !== undefined) set.editorsPick = p.data.editors_pick;
  if (p.data.event !== undefined) {
    const e = eventInput.safeParse(p.data.event);
    if (!e.success) return json({ errors: e.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 422);
    const { row, errors } = prepare(e.data, await db().select().from(venues), new Date());
    if (!row) return json({ errors }, 422);
    const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    const changed = (Object.keys(row) as (keyof typeof row)[]).filter((k) => k !== "verifiedAt" && !same(row[k], cur[k as keyof typeof cur]));
    Object.assign(set, row, { lockedFields: [...new Set([...cur.lockedFields, ...changed])], needsReview: false });
  }
  await db().update(events).set(set).where(eq(events.id, id));
  return json({ ok: true });
}
