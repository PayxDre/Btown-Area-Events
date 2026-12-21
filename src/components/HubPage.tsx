import { mailConfigured } from "@/lib/digest";
import { DEFAULTS, hasFilterParams, parseFilters, runFilters } from "@/lib/filters";
import { eventJsonLd, ldString } from "@/lib/jsonld";
import { listPublished } from "@/lib/repo";
import { siteUrl } from "@/lib/site";
import { connection } from "next/server";
import { Hub } from "./Hub";
import { SiteFooter, SiteHeader } from "./Shell";
import type { LANDING } from "@/lib/landing";

type Params = Record<string, string | string[] | undefined>;
export async function HubPage({ params, page }: { params: Params; page?: (typeof LANDING)[string] }) {
  await connection();
  const base = { ...DEFAULTS, ...page?.preset };
  const initial = parseFilters(params, base);
  const events = await listPublished();
  const now = new Date();
  const ld = runFilters(events, initial, {}, now).special.slice(0, 50).map((e) => eventJsonLd(e, siteUrl()));
  return (
    <>
      <SiteHeader />
      {ld.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(ld) }} />}
      <Hub events={events} nowIso={now.toISOString()} initial={initial} base={base} restore={!page && !hasFilterParams(params)} canSubscribe={mailConfigured()}
        heading={page?.heading ?? "What's happening in Boyertown, Gilbertsville & Pottstown"} intro={page?.intro ?? "Local events and open spots, with real drive times. Nothing from farther away."} />
      <SiteFooter />
    </>
  );
}
