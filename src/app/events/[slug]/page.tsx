import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EventDetail } from "@/components/EventDetail";
import { SiteFooter, SiteHeader } from "@/components/Shell";
import { driveTimes } from "@/lib/drive";
import { eventJsonLd, ldString } from "@/lib/jsonld";
import { getPublished } from "@/lib/repo";
import { siteUrl } from "@/lib/site";
import { TOWNS } from "@/lib/constants";
import { fmtWhen } from "@/lib/time";
import { driveFor } from "@/lib/types";

const load = cache(getPublished);
export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const e = await load((await params).slug);
  if (!e) return {};
  const description = `${e.isStanding ? e.hoursNote ?? "" : fmtWhen(e)} at ${e.venueName}. ${e.costLabel}. ${e.description}`.slice(0, 200);
  return { title: e.title, description, alternates: { canonical: `/events/${e.slug}` }, openGraph: { title: e.title, description, ...(e.imageUrl ? { images: [e.imageUrl] } : {}) } };
}
export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const e = await load((await params).slug);
  if (!e) notFound();
  const g = TOWNS[1];
  const times = e.lat != null && e.lng != null ? await driveTimes(g.zip, g, [{ lat: e.lat, lng: e.lng }]) : {};
  return (
    <>
      <SiteHeader />
      {!e.isStanding && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(eventJsonLd(e, siteUrl())) }} />}
      <main className="mx-auto max-w-2xl px-4 py-5">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-spruce underline underline-offset-4">All events</Link>
        <div className="overflow-hidden rounded-2xl border border-line bg-card"><EventDetail e={e} drive={driveFor(e, times)} heading="h1" /></div>
        <p className="mt-2 text-sm text-soft">Drive time is from Gilbertsville 19525. Pick another starting point on the main page.</p>
      </main>
      <SiteFooter />
    </>
  );
}
