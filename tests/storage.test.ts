import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, expect, it } from "vitest";

let bucket = false; const seen: string[] = [];
const server = createServer((req, res) => {
  seen.push(`${req.method} ${req.url?.replace(/[0-9a-f-]{36}/, "ID")}`); req.resume();
  req.on("end", () => {
    if (req.headers.apikey !== "k") { res.writeHead(401).end(); return; }
    if (req.url === "/storage/v1/bucket") { bucket = true; res.end("{}"); return; }
    if (!bucket) { res.writeHead(400).end('{"error":"Bucket not found"}'); return; }
    res.end("{}");
  });
});
beforeAll(async () => { await new Promise<void>((r) => server.listen(0, r)); process.env.SUPABASE_URL = `http://localhost:${(server.address() as AddressInfo).port}`; process.env.SUPABASE_SERVICE_ROLE_KEY = "k"; });
afterAll(() => { server.close(); });

it("creates the Supabase bucket on first upload, resizes, and returns a permanent URL", async () => {
  const { storeImage, isHostedImage } = await import("../src/lib/storage");
  const jpg = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "red" } }).jpeg().toBuffer();
  const r = await storeImage(jpg);
  expect(r.width).toBe(1600);
  expect(isHostedImage(r.url)).toBe(true);
  expect(isHostedImage("https://scontent.fbcdn.net/a.jpg")).toBe(false);
  expect(seen).toEqual(["POST /storage/v1/object/event-images/ID.webp", "POST /storage/v1/bucket", "POST /storage/v1/object/event-images/ID.webp"]);
});
