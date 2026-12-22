import { buildIcs, defaultEnd } from "@/lib/calendar";
import { getPublished, listPublished } from "@/lib/data";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => listPublished().map(({ slug }) => ({ slug }));
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const event = getPublished((await params).slug)!;
  const start = new Date(event.startTime ?? 0);
  return new Response(buildIcs(event.startTime ? [{ event, start, end: defaultEnd(event, start) }] : [], siteUrl()), { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
}
