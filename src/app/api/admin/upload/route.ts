import { json, requireAdmin } from "@/lib/auth";
import { ImageError, readUpload, storeImage } from "@/lib/storage";

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try { return json(await storeImage(await readUpload(req)), 201); }
  catch (e) { return json({ error: (e as Error).message }, e instanceof ImageError ? 400 : 502); }
}
