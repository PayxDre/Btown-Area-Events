import { json, requireIngestKey } from "@/lib/auth";
import { ingest } from "@/lib/ingest";

export const maxDuration = 60;
export async function POST(req: Request) {
  const denied = requireIngestKey(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as unknown;
  const items = Array.isArray(body) ? body : (body as { events?: unknown })?.events;
  if (!Array.isArray(items)) return json({ error: "Send a JSON array of events" }, 400);
  if (items.length > 100) return json({ error: "At most 100 events per request" }, 400);
  const results = await ingest(items, { publish: new URL(req.url).searchParams.get("autoPublish") === "true", origin: "agent" });
  const n = (a: string) => results.filter((r) => r.action === a).length;
  return json({ created: n("created"), updated: n("updated"), rejected: n("rejected"), results }, results.length && n("rejected") === results.length ? 422 : 200);
}
