"use client";
import { createElement } from "react";
import { Baby, Bike, Beer, BookOpen, Car, Flame, Heart, Landmark, Mic, Music, Palette, PartyPopper, Snowflake, Sprout, Star, TrainFront, Trees, Utensils, Accessibility, type LucideIcon } from "lucide-react";
import { AGE_GROUPS, SETTINGS, STATUSES, TICKET_STATUSES, labelOf, townOf } from "@/lib/constants";
import { mapsUrl } from "@/lib/geo";
import { asset } from "@/lib/site";
import { fmtWhen } from "@/lib/time";
import type { Drive, EventView } from "@/lib/types";

const ICONS: Record<string, LucideIcon> = {
  festivals: PartyPopper, "live-music": Music, shows: Mic, crafts: Palette, play: Baby, "trains-rides": TrainFront, "fire-company": Flame, "farms-markets": Sprout,
  museums: Landmark, "food-family": Utensils, "food-adult": Beer, parks: Trees, seasonal: Snowflake, sensory: Accessibility, "youth-sports": Bike, library: BookOpen,
};
export const iconFor = (e: EventView) => ICONS[e.categories[0]] ?? PartyPopper;

/** A real photo, or an honest typographic header. Never a stock picture. */
export function Visual({ e, big }: { e: EventView; big?: boolean }) {
  const box = big ? "aspect-[16/9]" : "aspect-[16/8]";
  if (e.imageUrl) return (
    <figure className={`relative overflow-hidden bg-line ${box}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already resized to WebP on upload */}
      <img src={asset(e.imageUrl)} alt={`${e.title} at ${e.venueName}`} loading="lazy" className={`size-full ${big ? "object-contain" : "object-cover"}`} />
      {big && e.imageCredit && <figcaption className="absolute right-0 bottom-0 bg-ink/75 px-2 py-0.5 text-xs text-white">{e.imageCredit}</figcaption>}
    </figure>
  );
  return (
    <div className={`relative flex items-end overflow-hidden p-4 text-white ${big ? "min-h-40" : "min-h-24"}`} style={{ background: townOf(e.town).color }} aria-hidden>
      {createElement(iconFor(e), { className: "absolute -top-3 -right-3 size-32 opacity-20", strokeWidth: 1.25 })}
      <span className={`relative max-w-[80%] font-display leading-tight font-bold ${big ? "text-2xl" : "text-lg"}`}>{e.venueName}</span>
    </div>
  );
}
export const TownPill = ({ town }: { town: string }) => <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: townOf(town).color }}>{townOf(town).label}</span>;
export function StatusBadge({ e }: { e: EventView }) {
  const bad = ["sold_out", "weather_postponed", "cancelled"].includes(e.status);
  const cls = bad ? "bg-red text-white" : e.status === "check_source" ? "bg-goldsoft text-[#6b4a00]" : "bg-mint text-spruce";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{labelOf(STATUSES, e.status)}</span>;
}
export const DriveLabel = ({ d }: { d?: Drive }) => <span className="inline-flex items-center gap-1.5"><Car className="size-4 shrink-0" aria-hidden />{d ? `${d.minutes} min · ${d.miles} mi` : "Drive time unavailable"}</span>;

export interface CardProps { e: EventView; drive?: Drive; saved: boolean; onSave: () => void; onOpen: () => void; compact?: boolean; label?: string; openNote?: string | null }
export function EventCard({ e, drive, saved, onSave, onOpen, compact, label, openNote }: CardProps) {
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-card">
      {label ? <p className="flex items-center gap-1.5 bg-gold px-4 py-1.5 text-sm font-bold"><Star className="size-4" aria-hidden />{label}</p> : null}
      {!compact && <Visual e={e} />}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5 pr-10">
          <TownPill town={e.town} />
          {e.isStanding ? <span className="rounded-full border border-ink px-2.5 py-0.5 text-xs font-bold">Standing Option</span> : null}
          {(!e.isStanding || e.status !== "confirmed") && <StatusBadge e={e} />}
          {e.sellOutRisk && e.status !== "sold_out" && <span className="rounded-full bg-red/10 px-2.5 py-0.5 text-xs font-bold text-red">May sell out</span>}
          {e.editorsPick && !label && <span className="rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold">Editor&apos;s Pick</span>}
        </div>
        <h3 className="text-lg leading-snug font-bold">
          <a href={asset(`/events/${e.slug}/`)} onClick={(ev) => { if (!ev.metaKey && !ev.ctrlKey && !ev.shiftKey) { ev.preventDefault(); onOpen(); } }} className="underline-offset-4 hover:underline">{e.title}</a>
        </h3>
        <p className="text-sm font-semibold">{e.isStanding ? e.hoursNote ?? "Check hours before you go" : fmtWhen(e)}</p>
        {openNote && <p className="text-sm font-semibold text-red">{openNote}</p>}
        <p className="text-sm text-soft"><a href={mapsUrl(e.venueName, e.address)} target="_blank" rel="noopener" className="underline decoration-line underline-offset-4 hover:decoration-ink">{e.venueName}</a></p>
        {!compact && <p className="line-clamp-3 text-sm text-soft">{e.description}</p>}
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm">
          <DriveLabel d={drive} />
          <span className="font-semibold">{e.costLabel}</span>
        </div>
        {!compact && <p className="text-xs text-soft">{labelOf(SETTINGS, e.setting)} · {labelOf(TICKET_STATUSES, e.ticketStatus)} · {e.ageGroups.map((a) => labelOf(AGE_GROUPS, a)).join(", ")}</p>}
      </div>
      <button type="button" onClick={onSave} aria-pressed={saved} aria-label={saved ? `Remove ${e.title} from saved` : `Save ${e.title}`} className={`absolute right-2 grid size-11 place-items-center rounded-full border border-line bg-card ${label ? "top-10" : "top-2"}`}>
        <Heart className={`size-5 ${saved ? "fill-red text-red" : ""}`} aria-hidden />
      </button>
    </article>
  );
}
