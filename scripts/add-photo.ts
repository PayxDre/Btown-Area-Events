/** npx tsx scripts/add-photo.ts <image file> <short-name>. Prints the path to use as image_url. */
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { slugify } from "../src/lib/dedupe";

async function main() {
  const [src, name] = process.argv.slice(2);
  if (!src || !name) throw new Error("Usage: add-photo.ts <image file> <short-name>");
  const { width = 0, height = 0 } = await sharp(src).metadata();
  if (width < 300 || height < 200) throw new Error(`Too small (${width}x${height}); needs at least 300x200`);
  const out = `/photos/${slugify(name)}.webp`;
  // Re-encoding also strips hidden data such as GPS position.
  const buf = await sharp(src, { limitInputPixels: 50_000_000 }).rotate().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  writeFileSync(`public${out}`, buf);
  console.log(out, `${Math.round(buf.length / 1024)} KB`);
}
main().catch((e) => { console.error((e as Error).message); process.exit(1); });
