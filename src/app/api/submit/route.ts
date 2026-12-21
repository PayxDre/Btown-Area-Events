import { z } from "zod";
import { json, limited } from "@/lib/auth";
import { ingest } from "@/lib/ingest";

const who = z.object({ submitter_name: z.string().trim().min(2).max(100), submitter_email: z.email().max(200), website: z.string().optional() });
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const p = who.safeParse(body);
  if (!p.success) return json({ error: "Add your name and a valid email so we can check details with you." }, 400);
  if (p.data.website) return json({ ok: true }); // honeypot field, hidden from people
  if (await limited(req, "submit", 6, 3600)) return json({ error: "That's a lot of submissions at once. Try again in an hour." }, 429);
  const { title, town, start_time, end_time, venue_name, address, indoor_outdoor, cost_label, is_free, age_groups, categories, description, source_url, ticket_status } = body!;
  const [r] = await ingest([{ title, town, start_time, end_time, venue_name, address, indoor_outdoor, cost_label, is_free, age_groups, categories, description, source_url: source_url || null, ticket_status, status: "check_source" }],
    { publish: false, origin: "submission", submitter: { name: p.data.submitter_name, email: p.data.submitter_email } });
  if (r.action === "rejected") return json({ error: "Please fix these and send again:", details: r.errors }, 422);
  return json({ ok: true, alreadyListed: r.action === "updated" && r.publish_state === "published" });
}
