"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Car, ChevronDown, Cloud, CloudFog, CloudLightning, CloudRain, Heart, List, Map as MapIcon, Route, Search, SlidersHorizontal, Snowflake, Sun, Umbrella } from "lucide-react";
import { DATE_PRESETS, TOWNS } from "@/lib/constants";
import { activeCount, comingUp, hasFilterParams, parseFilters, isOver, needsBooking, openOn, quickPicks, runFilters, toQuery, type Filters } from "@/lib/filters";
import { addDays, daysIn, dayKey, dow, fmtDay, fmtDayLong, resolveRange } from "@/lib/time";
import { driveFor, type DriveMap, type EventView } from "@/lib/types";
import { townTimes, zipTimes } from "@/lib/drive";
import { forecast, isIndoorDay, type DayWeather } from "@/lib/weather";
import { Dialog } from "./Dialog";
import { EventCard } from "./EventCard";
import { EventDetail } from "./EventDetail";
import { FilterSheet, OriginPicker, toggle } from "./FilterSheet";
import { PlanSheet } from "./Plan";
import { readLocal, useLocal, writeLocal } from "./store";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <p className="p-6 text-soft">Loading map…</p> });
const WX = { sun: Sun, cloud: Cloud, fog: CloudFog, rain: CloudRain, snow: Snowflake, storm: CloudLightning };
const NONE: string[] = [];
const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="mb-3 text-2xl font-bold">{children}</h2>;
const GRID = "grid gap-4 sm:grid-cols-2";

interface Props { events: EventView[]; nowIso: string; initial: Filters; base: Filters; restore: boolean; heading: string; intro: string }
export function Hub({ events, nowIso, initial, base, restore, heading, intro }: Props) {
  const [f, setF] = useState(initial);
  const [now, setNow] = useState(() => new Date(nowIso));
  const [sheet, setSheet] = useState<"filters" | "plan" | null>(null);
  const [open, setOpen] = useState<EventView | null>(null);
  const [onlySaved, setOnlySaved] = useState(false);
  const [drive, setDrive] = useState<{ zip: string; times: DriveMap; error?: string }>({ zip: "", times: {} });
  const [wx, setWx] = useState<DayWeather[] | null>(null);
  const [saved, setSaved] = useLocal<string[]>("saved", NONE);
  const [plan, setPlan] = useLocal<string[]>("plan", NONE);

  const set = useCallback((p: Partial<Filters>) => setF((cur) => {
    const next = { ...cur, ...p };
    const q = toQuery(next, base);
    // Next.js patches replaceState, which must not run during render.
    queueMicrotask(() => window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname));
    // Lasting preferences only; dates and searches are for this visit.
    const { towns, windows, ages, settings, costs, xcats, origin, maxDrive } = next;
    queueMicrotask(() => writeLocal("prefs", { towns, windows, ages, settings, costs, xcats, origin, maxDrive }));
    return next;
  }), [base]);

  // The page is a file built earlier, so the clock, the URL and saved preferences are read once it opens.
  /* eslint-disable react-hooks/set-state-in-effect -- none of these exist when the file is built */
  useEffect(() => {
    setNow(new Date());
    const params = Object.fromEntries(new URLSearchParams(window.location.search));
    if (hasFilterParams(params)) { setF(parseFilters(params, base)); return; }
    const prefs = restore ? readLocal<Partial<Filters> | null>("prefs", null) : null;
    if (prefs) set(prefs);
  }, [restore, set, base]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  useEffect(() => { forecast().then(setWx, () => setWx([])); }, []);
  const near = townTimes(f.origin);
  useEffect(() => {
    if (townTimes(f.origin)) return;
    let live = true;
    zipTimes(f.origin, events.flatMap((e) => (e.lat != null && e.lng != null ? [{ lat: e.lat, lng: e.lng }] : [])))
      .then((times) => { if (live) setDrive({ zip: f.origin, times }); }, (e: Error) => { if (live) setDrive({ zip: f.origin, times: {}, error: e.message }); });
    return () => { live = false; };
  }, [f.origin, events]);

  const times = useMemo(() => near ?? (drive.zip === f.origin ? drive.times : {}), [near, drive, f.origin]);
  const pool = useMemo(() => (onlySaved ? events.filter((e) => saved.includes(e.id)) : events), [events, onlySaved, saved]);
  const r = useMemo(() => runFilters(pool, f, times, now), [pool, f, times, now]);
  const picks = useMemo(() => quickPicks(r, times), [r, times]);
  const ahead = useMemo(() => comingUp(pool, f, times, now), [pool, f, times, now]);
  const listed = useMemo(() => [...r.special, ...r.standing], [r]);
  const planned = plan.map((id) => events.find((e) => e.id === id)).filter((e): e is EventView => !!e && !isOver(e, now));
  const weekend = resolveRange("weekend", now);
  const wxDays = (wx ?? []).filter((d) => d.day >= weekend.from && d.day <= weekend.to);
  const count = activeCount(f), today = dayKey(now);
  const venues = useMemo(() => [...new Map(listed.map((e) => [e.venueName, e])).values()].sort((a, b) => (driveFor(a, times)?.minutes ?? 999) - (driveFor(b, times)?.minutes ?? 999)), [listed, times]);
  const openEvent = useCallback((e: EventView) => setOpen(e), []);
  const clear = () => { setOnlySaved(false); set({ ...base, origin: f.origin, view: f.view }); };
  const card = (e: EventView, extra?: { compact?: boolean; label?: string }) => <EventCard key={e.id} e={e} drive={driveFor(e, times)} saved={saved.includes(e.id)} onSave={() => setSaved(toggle(saved, e.id))} onOpen={() => setOpen(e)} openNote={openOn(e, r.range)} {...extra} />;
  const from = TOWNS.find((t) => t.zip === f.origin)?.label ?? f.origin;
  const isWeekend = f.date === "weekend" || f.date === "next-weekend";
  // A Friday–Sunday view names every day, so an empty Friday reads as empty rather than missing.
  const dayList = isWeekend && r.special.length ? daysIn(r.range).map((day) => r.days.find((d) => d.day === day) ?? { day, events: [] }) : r.days;

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-6 pb-4">
        <h1 className="text-3xl leading-tight font-extrabold sm:text-4xl">{heading}</h1>
        <p className="mt-1 max-w-prose text-soft">{intro}</p>
        {wxDays.length > 0 && (
          <section aria-label="Weekend weather" className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-mint px-4 py-3">
            {wxDays.map((d) => { const I = WX[d.icon]; return <p key={d.day} className="flex items-center gap-2 text-sm"><I className="size-5 text-spruce" aria-hidden /><b>{fmtDay(d.day).split(",")[0]}</b> {d.hi}°/{d.lo}° <span className="text-soft">{d.label}{d.rain >= 20 ? `, ${d.rain}%` : ""}</span></p>; })}
            {wxDays.some(isIndoorDay) && !f.rainy && <button className="btn sm:ml-auto" onClick={() => set({ rainy: true })}><Umbrella className="size-4" aria-hidden />Show Indoor Picks</button>}
          </section>
        )}
      </div>

      <div className="sticky top-0 z-30 border-y border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto max-w-6xl space-y-2 px-4 py-2">
          <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Town">
            <button className="chip" aria-pressed={!f.towns.length} onClick={() => set({ towns: [] })}>All 3 Towns</button>
            {TOWNS.map((t) => <button key={t.id} className="chip" aria-pressed={f.towns.includes(t.id)} onClick={() => { const n = toggle(f.towns, t.id); set({ towns: n.length === 3 ? [] : n }); }}><i className="size-2.5 rounded-full ring-1 ring-white" style={{ background: t.color }} aria-hidden />{t.label}</button>)}
          </div>
          <div className="no-bar -mx-4 flex items-center gap-2 overflow-x-auto px-4">
            <button className="chip" onClick={() => setSheet("filters")}><SlidersHorizontal className="size-4" aria-hidden />Filters{count ? ` (${count})` : ""}</button>
            <select aria-label="Date" className="chip appearance-none" value={DATE_PRESETS.some((d) => d.id === f.date) ? f.date : "custom"} onChange={(e) => (e.target.value === "custom" ? setSheet("filters") : set({ date: e.target.value }))}>
              {DATE_PRESETS.map((d) => <option key={d.id} value={d.id}>{d.label}{d.id === "weekend" ? " (Fri-Sun)" : ""}</option>)}<option value="custom">{DATE_PRESETS.some((d) => d.id === f.date) ? "Pick dates…" : `${fmtDay(r.range.from)} – ${fmtDay(r.range.to)}`}</option>
            </select>
            <button className="chip" aria-pressed={f.xcats.includes("library")} onClick={() => set({ xcats: toggle(f.xcats, "library"), cats: f.cats.filter((c) => c !== "library") })}>Hide Library / Storytimes</button>
            <button className="chip" aria-pressed={f.rainy} onClick={() => set({ rainy: !f.rainy })}><Umbrella className="size-4" aria-hidden />Rainy / Cold Day</button>
            <button className="chip" aria-pressed={f.ages.includes("toddlers")} onClick={() => set({ ages: toggle(f.ages, "toddlers") })}>Toddlers</button>
            <button className="chip" aria-pressed={f.costs.includes("free")} onClick={() => set({ costs: toggle(f.costs, "free") })}>Free</button>
            <button className="chip" aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)}><Heart className="size-4" aria-hidden />Saved ({saved.length})</button>
          </div>
        </div>
      </div>

      <main className={`mx-auto px-4 pt-5 ${f.view === "map" ? "max-w-[100rem] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6" : "max-w-6xl"}`}>
        {f.view === "map" && (
          <div className="fixed inset-0 z-40 bg-paper lg:sticky lg:top-32 lg:z-10 lg:order-2 lg:h-[calc(100dvh-9rem)] lg:overflow-hidden lg:rounded-xl lg:border lg:border-line">
            <MapView events={listed} drive={times} onOpen={openEvent} />
          </div>
        )}
        <div className="space-y-9">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-56 flex-1"><span className="sr-only">Search events</span><Search className="pointer-events-none absolute top-3 left-3 size-5 text-soft" aria-hidden /><input type="search" className="field pl-10" placeholder="Search trains, pancakes, live music" value={f.q} onChange={(e) => set({ q: e.target.value })} /></label>
            <OriginPicker f={f} set={set} error={drive.zip === f.origin ? drive.error : undefined} />
            <label className="flex items-center gap-2 text-sm font-medium">Sort by<select className="field w-auto" value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}><option value="time">Start time</option><option value="drive">Drive time</option></select></label>
          </div>
          <p aria-live="polite" className="sr-only">{listed.length} listings</p>

          {picks.length > 1 && <section><H2>Quick picks</H2><div className={`no-bar -mx-4 grid snap-x auto-cols-[80%] grid-flow-col gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 ${f.view === "map" ? "sm:auto-cols-[16rem]" : "sm:auto-cols-fr"} sm:px-0`}>{picks.map((p) => <div key={p.label} className="snap-center">{card(p.event, { compact: true, label: p.label })}</div>)}</div></section>}

          {venues.length > 1 && (
            <details className="group rounded-xl border border-line bg-card">
              <summary className="flex min-h-12 list-none items-center gap-2 px-4 font-semibold"><Car className="size-5" aria-hidden />Drive times from {from}<ChevronDown className="ml-auto size-5 group-open:rotate-180" aria-hidden /></summary>
              <ul className="border-t border-line px-4 pb-2">{venues.map((e) => { const d = driveFor(e, times); return <li key={e.venueName} className="flex justify-between gap-3 border-b border-line py-2 text-sm last:border-0"><button className="text-left underline-offset-4 hover:underline" onClick={() => setOpen(e)}>{e.venueName}</button><span className="shrink-0 font-semibold tabular-nums">{d ? `${d.minutes} min · ${d.miles} mi` : "Unavailable"}</span></li>; })}</ul>
            </details>
          )}

          {dayList.map((d) => <section key={d.day}><H2>{fmtDayLong(d.day)}</H2>{d.events.length ? <div className={`${GRID} ${f.view === "map" ? "" : "lg:grid-cols-3"}`}>{d.events.map((e) => card(e))}</div> : <p className="text-soft">Nothing one-time listed for {fmtDay(d.day).split(",")[0]} yet.{r.standing.length ? " See the standing picks below." : ""}</p>}</section>)}

          {!r.special.length && (
            <div className="rounded-xl border border-line bg-card p-5">
              <p className="font-display text-xl font-bold">{f.special ? `No one-time events match ${r.range.from === r.range.to ? fmtDay(r.range.from) : `${fmtDay(r.range.from)} – ${fmtDay(r.range.to)}`}` : "One-time events are switched off"}</p>
              <p className="mt-1 text-soft">{r.standing.length ? "These places are open anyway." : "Try more dates or fewer filters."}</p>
              <div className="mt-3 flex flex-wrap gap-2">{(count > 0 || f.q || f.towns.length > 0 || onlySaved) && <button className="btn" onClick={clear}>Clear filters</button>}<button className="btn" onClick={() => set({ date: `${today}..${addDays(today, 30)}`, special: true })}>See the next 30 days</button></div>
            </div>
          )}

          {r.standing.length > 0 && <section><H2>Always-open picks</H2><p className="-mt-2 mb-3 text-sm text-soft">{r.standingAuto ? "It's a quiet stretch, so here's what's open. " : ""}Holiday hours can differ.</p><div className={`${GRID} ${f.view === "map" ? "" : "lg:grid-cols-3"}`}>{r.standing.map((e) => card(e))}</div></section>}

          {ahead.length > 0 && <section><H2>Coming up: book ahead</H2><p className="-mt-2 mb-3 text-sm text-soft">One to four weeks out. Events that need tickets or fill up come first.</p><div className="no-bar -mx-4 grid snap-x auto-cols-[80%] grid-flow-col gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:auto-cols-[18rem] sm:px-0">{ahead.map((e) => <div key={e.id} className="snap-center">{card(e, { compact: true, label: needsBooking(e) ? "Book ahead" : undefined })}</div>)}</div></section>}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center gap-2 px-4">
        <button className="btn btn-main shadow-lg" onClick={() => set({ view: f.view === "map" ? "list" : "map" })}>{f.view === "map" ? <><List className="size-4" aria-hidden />List</> : <><MapIcon className="size-4" aria-hidden />Map</>}</button>
        {planned.length > 0 && <button className="btn shadow-lg" onClick={() => setSheet("plan")}><Route className="size-4" aria-hidden />My day ({planned.length})</button>}
        {f.view === "map" && <button className="btn shadow-lg lg:hidden" onClick={() => setSheet("filters")}><SlidersHorizontal className="size-4" aria-hidden />Filters{count ? ` (${count})` : ""}</button>}
      </div>

      {sheet === "filters" && <FilterSheet f={f} set={set} today={today} count={listed.length} onClear={clear} onClose={() => setSheet(null)} originError={drive.zip === f.origin ? drive.error : undefined} />}
      {sheet === "plan" && <PlanSheet events={planned} defaultDay={dow(r.range.from) === 0 || r.range.from > today ? r.range.from : today} onRemove={(id) => { setPlan(plan.filter((x) => x !== id)); if (planned.length <= 1) setSheet(null); }} onClear={() => { setPlan([]); setSheet(null); }} onClose={() => setSheet(null)} />}
      {open && <Dialog title={open.venueName} onClose={() => setOpen(null)}><EventDetail e={open} drive={driveFor(open, times)} /></Dialog>}
    </>
  );
}
