import { json, requireAdmin } from "@/lib/auth";
import { ingest } from "@/lib/ingest";

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [r] = await ingest([await req.json().catch(() => null)], { publish: true, origin: "admin" });
  return json(r, r.action === "rejected" ? 422 : 200);
}
