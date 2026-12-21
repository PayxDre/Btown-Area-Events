import { forecast } from "@/lib/weather";

export async function GET() {
  try {
    return Response.json({ days: await forecast() }, { headers: { "Cache-Control": "public, max-age=900, s-maxage=10800" } });
  } catch (e) {
    console.error("weather unavailable:", (e as Error).message);
    return Response.json({ error: "Forecast unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
