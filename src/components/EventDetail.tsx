"use client";
import { useState } from "react";
import { CalendarPlus, Check, ExternalLink, Heart, Navigation, Plus, Share2 } from "lucide-react";
import { AGE_GROUPS, CATEGORIES, SETTINGS, TICKET_STATUSES, TIME_WINDOWS, labelOf } from "@/lib/constants";
import { directions, googleUrl, shareText } from "@/lib/calendar";
import { asset, siteUrl } from "@/lib/site";
import { fmtDay, fmtWhen, dayKey } from "@/lib/time";
import type { Drive, EventView } from "@/lib/types";
import { DriveLabel, StatusBadge, TownPill, Visual } from "./EventCard";
import { useLocal } from "./store";

const NONE: string[] = [];
export async function shareOrCopy(text: string, setDone: (s: string) => void) {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text); setDone("Copied");
  } catch (e) { if ((e as Error).name !== "AbortError") setDone("Couldn't copy"); }
  setTimeout(() => setDone(""), 2000);
}
export function EventDetail({ e, drive, heading: H = "h2" }: { e: EventView; drive?: Drive; heading?: "h1" | "h2" }) {
  const [saved, setSaved] = useLocal<string[]>("saved", NONE);
  const [plan, setPlan] = useLocal<string[]>("plan", NONE);
  const [note, setNote] = useState("");
  const isSaved = saved.includes(e.id), inPlan = plan.includes(e.id);
  const google = googleUrl(e);
  const rows: [string, React.ReactNode][] = [
    ["When", e.isStanding ? e.hoursNote ?? "Check hours before you go" : fmtWhen(e)],
    ["Where", <><a key="m" className="font-semibold underline underline-offset-4" target="_blank" rel="noopener" href={directions(e)}>{e.venueName}</a><br />{e.address}</>],
    ["Drive", <DriveLabel key="d" d={drive} />],
    ["Cost", e.costLabel],
    ["Tickets", <>{labelOf(TICKET_STATUSES, e.ticketStatus)}{e.registrationDeadline ? `. Book by ${fmtDay(dayKey(e.registrationDeadline))}` : ""}{e.sellOutRisk ? ". May sell out" : ""}</>],
    ["Setting", labelOf(SETTINGS, e.setting)],
    ["Good for", e.ageGroups.map((a) => labelOf(AGE_GROUPS, a)).join(", ")],
    ["Time of day", e.timeWindows.map((a) => labelOf(TIME_WINDOWS, a)).join(", ")],
    ["Type", e.categories.map((a) => labelOf(CATEGORIES, a)).join(", ")],
  ];
  return (
    <div>
      <Visual e={e} big />
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-1.5"><TownPill town={e.town} />{e.isStanding && <span className="rounded-full border border-ink px-2.5 py-0.5 text-xs font-bold">Standing Option</span>}<StatusBadge e={e} /></div>
        <H className="text-2xl leading-tight font-bold">{e.title}</H>
        <p className="max-w-prose leading-relaxed">{e.description}</p>
        {e.status === "check_source" && <p className="rounded-lg bg-goldsoft p-3 text-sm">We couldn&apos;t confirm every detail. Check the source page before you go.</p>}
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-main" href={directions(e)} target="_blank" rel="noopener"><Navigation className="size-4" aria-hidden />Directions</a>
          {!e.isStanding && <a className="btn" href={asset(`/events/${e.slug}/event.ics`)}><CalendarPlus className="size-4" aria-hidden />Add to Calendar</a>}
          {google && <a className="btn" href={google} target="_blank" rel="noopener">Google Calendar</a>}
          <button className="btn" onClick={() => shareOrCopy(shareText(e, `${siteUrl()}/events/${e.slug}/`), setNote)}><Share2 className="size-4" aria-hidden />{note || "Share"}</button>
          <button className="btn" aria-pressed={isSaved} onClick={() => setSaved(isSaved ? saved.filter((i) => i !== e.id) : [...saved, e.id])}><Heart className={`size-4 ${isSaved ? "fill-red text-red" : ""}`} aria-hidden />{isSaved ? "Saved" : "Save"}</button>
          <button className="btn" aria-pressed={inPlan} disabled={!inPlan && plan.length >= 3} onClick={() => setPlan(inPlan ? plan.filter((i) => i !== e.id) : [...plan, e.id])}>{inPlan ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}{inPlan ? "In my day" : plan.length >= 3 ? "My day is full (3)" : "Add to my day"}</button>
        </div>
        <dl className="grid grid-cols-[6.5rem_1fr] border-t border-line text-sm">
          {rows.map(([k, v]) => <div key={k} className="col-span-2 grid grid-cols-subgrid border-b border-line py-2.5"><dt className="text-soft">{k}</dt><dd>{v}</dd></div>)}
        </dl>
        {e.sourceUrl && <a href={e.sourceUrl} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-spruce underline underline-offset-4">See the official page<ExternalLink className="size-4" aria-hidden /></a>}
        {e.verifiedAt && <p className="text-xs text-soft">Last checked {fmtDay(dayKey(e.verifiedAt))}</p>}
      </div>
    </div>
  );
}
