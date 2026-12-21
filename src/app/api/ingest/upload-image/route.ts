import { json, requireIngestKey } from "@/lib/auth";
import { ImageError, readUpload, storeImage } from "@/lib/storage";

export async function POST(req: Request) {
  const denied = requireIngestKey(req);
  if (denied) return denied;
  try {
    return json(await storeImage(await readUpload(req)), 201);
  } catch (e) {
    if (e instanceof ImageError) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: (e as Error).message }, 502);
  }
}
