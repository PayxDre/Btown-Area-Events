import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import { TOWNS } from "@/lib/constants";

export function SiteHeader() {
  return (
    <header className="bg-spruce text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold">
          <span className="flex gap-1" aria-hidden>{TOWNS.map((t) => <i key={t.id} className="size-3 rounded-full ring-2 ring-white" style={{ background: t.color }} />)}</span>
          {SITE_NAME}
        </Link>
        <Link href="/submit" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold underline-offset-4 hover:underline">Add an event</Link>
      </div>
    </header>
  );
}
export function SiteFooter() {
  const links = [["This weekend", "/this-weekend"], ["Today", "/today"], ["Boyertown", "/boyertown"], ["Gilbertsville", "/gilbertsville"], ["Pottstown", "/pottstown"], ["Rainy day", "/indoor-rainy-day"], ["Free", "/free"], ["Toddlers", "/toddlers"], ["Add an event", "/submit"]];
  return (
    <footer className="mt-12 border-t border-line pb-28">
      <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-soft">
        <nav aria-label="Site" className="flex flex-wrap gap-x-5">{links.map(([l, h]) => <Link key={h} href={h} className="py-2 font-medium text-ink underline-offset-4 hover:underline">{l}</Link>)}</nav>
        <p className="mt-4 max-w-prose">Plans change. Check the event&apos;s own page before you drive over. Drive times are typical, without live traffic. Weather by <a className="underline" href="https://open-meteo.com/">Open-Meteo</a>; routes and map data © <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors.</p>
      </div>
    </footer>
  );
}
