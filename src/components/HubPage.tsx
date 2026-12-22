import { listPublished } from "@/lib/data";
import { DEFAULTS, runFilters } from "@/lib/filters";
import { eventJsonLd, ldString } from "@/lib/jsonld";
import type { LANDING } from "@/lib/landing";
import { siteUrl } from "@/lib/site";
import { Hub } from "./Hub";
import { SiteFooter, SiteHeader } from "./Shell";

export function HubPage({ page }: { page?: (typeof LANDING)[string] }) {
  const base = { ...DEFAULTS, ...page?.preset };
  const events = listPublished();
  const now = new Date();
  const ld = runFilters(events, base, {}, now).special.slice(0, 50).map((e) => eventJsonLd(e, siteUrl()));
  return (
    <>
      <SiteHeader />
      {ld.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(ld) }} />}
      <Hub events={events} nowIso={now.toISOString()} initial={base} base={base} restore={!page}
        heading={page?.heading ?? "What's happening in Boyertown, Gilbertsville & Pottstown"} intro={page?.intro ?? "Local events and open spots, with real drive times. Nothing from farther away."} />
      <SiteFooter />
    </>
  );
}
