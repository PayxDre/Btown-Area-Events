import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { siteUrl } from "./site";

export const MAX_UPLOAD = 4 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB
export const LOCAL_DIR = path.join(process.cwd(), ".uploads");
const bucket = () => process.env.SUPABASE_STORAGE_BUCKET || "event-images";
const supa = () => (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? { url: process.env.SUPABASE_URL.replace(/\/$/, ""), key: process.env.SUPABASE_SERVICE_ROLE_KEY } : null);
const publicBase = () => { const s = supa(); return s ? `${s.url}/storage/v1/object/public/${bucket()}/` : `${siteUrl()}/api/media/`; };

/** Only images we host are ever shown; hotlinked Facebook images expire. */
export const isHostedImage = (url: string) => url.startsWith(publicBase());

export class ImageError extends Error {}
/** Re-encodes to WebP, which also strips EXIF data such as GPS position. */
export async function storeImage(input: Buffer): Promise<{ url: string; width: number; height: number }> {
  if (!input.length) throw new ImageError("Empty file");
  if (input.length > MAX_UPLOAD) throw new ImageError("Image is larger than 4 MB");
  let out;
  try {
    const img = sharp(input, { limitInputPixels: 50_000_000 });
    const meta = await img.metadata();
    if (!["jpeg", "png", "webp", "avif", "heif", "gif"].includes(meta.format ?? "")) throw new ImageError("Send a JPEG, PNG, WebP, AVIF or GIF");
    if ((meta.width ?? 0) < 300 || (meta.height ?? 0) < 200) throw new ImageError("Image is too small (minimum 300×200)");
    out = await img.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  } catch (e) {
    throw e instanceof ImageError ? e : new ImageError("That file is not a readable image");
  }
  const name = `${randomUUID()}.webp`;
  const s = supa();
  if (s) {
    const auth = { Authorization: `Bearer ${s.key}`, apikey: s.key };
    const put = () => fetch(`${s.url}/storage/v1/object/${bucket()}/${name}`, {
      method: "POST", headers: { ...auth, "Content-Type": "image/webp", "Cache-Control": "max-age=31536000" }, body: new Uint8Array(out.data),
    });
    let res = await put();
    if (!res.ok && /bucket not found/i.test(await res.clone().text())) {
      await fetch(`${s.url}/storage/v1/bucket`, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ id: bucket(), name: bucket(), public: true }) });
      res = await put();
    }
    if (!res.ok) throw new Error(`Supabase Storage ${res.status}: ${(await res.text()).slice(0, 200)}`);
  } else {
    // A serverless disk is wiped between requests, so refuse rather than lose photos.
    if (process.env.VERCEL) throw new Error("Image storage is not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(path.join(LOCAL_DIR, name), out.data);
  }
  return { url: publicBase() + name, width: out.info.width, height: out.info.height };
}
export async function readUpload(req: Request): Promise<Buffer> {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD * 1.4) throw new ImageError("Image is larger than 4 MB");
  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    const file = form?.get("file") ?? form?.get("image");
    if (!(file instanceof File)) throw new ImageError('Send the image as the multipart field "file"');
    return Buffer.from(await file.arrayBuffer());
  }
  const body = (await req.json().catch(() => null)) as { image_base64?: unknown } | null;
  if (typeof body?.image_base64 !== "string") throw new ImageError('Send multipart field "file", or JSON {"image_base64": "…"}');
  return Buffer.from(body.image_base64.replace(/^data:[^,]*,/, ""), "base64");
}
