"use client";
import { AGE_GROUPS, CATEGORIES, COSTS, DATE_PRESETS, DRIVE_LIMITS, SETTINGS, TIME_WINDOWS, TOWNS } from "@/lib/constants";
import type { Filters } from "@/lib/filters";
import { addDays, isCustomRange } from "@/lib/time";
import { Dialog } from "./Dialog";
import { useState } from "react";

export const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
type Set = (p: Partial<Filters>) => void;

const Group = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <fieldset className="border-b border-line px-5 py-4"><legend className="float-left mb-2 w-full font-bold">{label}{hint && <span className="ml-2 text-sm font-normal text-soft">{hint}</span>}</legend><div className="clear-both flex flex-wrap gap-2">{children}</div></fieldset>
);
export function OriginPicker({ f, set, error }: { f: Filters; set: Set; error?: string }) {
  const known = TOWNS.some((t) => t.zip === f.origin);
  const [custom, setCustom] = useState(!known); const [zip, setZip] = useState(known ? "" : f.origin);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm font-medium" htmlFor="origin">Driving from</label>
      <select id="origin" className="field w-auto" value={custom ? "custom" : f.origin} onChange={(e) => { if (e.target.value === "custom") setCustom(true); else { setCustom(false); set({ origin: e.target.value }); } }}>
        {[TOWNS[1], TOWNS[0], TOWNS[2]].map((t) => <option key={t.zip} value={t.zip}>{t.label} {t.zip}</option>)}<option value="custom">Another ZIP</option>
      </select>
      {custom && <input aria-label="Your ZIP code" className="field w-28" inputMode="numeric" maxLength={5} placeholder="ZIP" value={zip} onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setZip(v); if (v.length === 5) set({ origin: v }); }} />}
      {error && <p role="alert" className="w-full text-sm text-red">{error}</p>}
    </div>
  );
}
export function FilterSheet({ f, set, today, count, onClear, onClose, originError }: { f: Filters; set: Set; today: string; count: number; onClear: () => void; onClose: () => void; originError?: string }) {
  const multi = (key: "windows" | "ages" | "settings" | "costs", list: readonly { id: string; label: string; hint?: string }[]) =>
    list.map((o) => <button key={o.id} type="button" className="chip" aria-pressed={f[key].includes(o.id)} onClick={() => set({ [key]: toggle(f[key], o.id) })}>{o.label}{o.hint && <span className="text-xs opacity-75">{o.hint}</span>}</button>);
  const [from, to] = isCustomRange(f.date) ? f.date.split("..") : ["", ""];
  // Tap once to show only, again to hide, again to clear.
  const cycle = (id: string) => f.cats.includes(id) ? set({ cats: toggle(f.cats, id), xcats: [...f.xcats, id] }) : f.xcats.includes(id) ? set({ xcats: toggle(f.xcats, id) }) : set({ cats: [...f.cats, id] });
  return (
    <Dialog title="Filters" onClose={onClose} side footer={<><button className="btn" onClick={onClear}>Clear all</button><button className="btn btn-main flex-1" onClick={onClose}>Show {count} {count === 1 ? "listing" : "listings"}</button></>}>
      <Group label="Quick switches">
        <button className="chip" aria-pressed={f.xcats.includes("library")} onClick={() => set({ xcats: toggle(f.xcats, "library"), cats: f.cats.filter((c) => c !== "library") })}>Hide Library / Storytimes</button>
        <button className="chip" aria-pressed={f.rainy} onClick={() => set({ rainy: !f.rainy })}>Rainy / Cold Day Backup</button>
      </Group>
      <Group label="When">
        {DATE_PRESETS.map((d) => <button key={d.id} className="chip" aria-pressed={f.date === d.id} onClick={() => set({ date: d.id })}>{d.label}</button>)}
        <div className="flex w-full items-center gap-2 pt-1"><input type="date" aria-label="From date" className="field" min={today} value={from} onChange={(e) => e.target.value && set({ date: `${e.target.value}..${to >= e.target.value ? to : e.target.value}` })} /><span>to</span>
          <input type="date" aria-label="To date" className="field" min={from || today} max={addDays(from || today, 59)} value={to} onChange={(e) => e.target.value && set({ date: `${from || today}..${e.target.value}` })} /></div>
      </Group>
      <Group label="Time of day" hint="Plan around naps">{multi("windows", TIME_WINDOWS)}</Group>
      <Group label="Who's coming">{multi("ages", AGE_GROUPS)}</Group>
      <Group label="Setting">{multi("settings", SETTINGS)}</Group>
      <Group label="Cost and tickets">{multi("costs", COSTS)}</Group>
      <Group label="Drive time"><div className="w-full"><OriginPicker f={f} set={set} error={originError} /></div>
        {[...DRIVE_LIMITS, 0].map((m) => <button key={m} className="chip" aria-pressed={f.maxDrive === m} onClick={() => set({ maxDrive: m })}>{m ? `Under ${m} min` : "Any"}</button>)}</Group>
      <Group label="Type of event" hint="Tap to show only, tap again to hide">
        {CATEGORIES.map((c) => { const inc = f.cats.includes(c.id), exc = f.xcats.includes(c.id); return <button key={c.id} className="chip" aria-pressed={inc} data-exclude={exc} aria-label={`${c.label}: ${inc ? "showing only" : exc ? "hidden" : "no preference"}`} onClick={() => cycle(c.id)}>{c.label}</button>; })}
      </Group>
      <Group label="Listings">
        <button className="chip" aria-pressed={f.special} onClick={() => set({ special: !f.special })}>Special / One-Time Events</button>
        <button className="chip" aria-pressed={f.standing === "on"} onClick={() => set({ standing: f.standing === "on" ? "off" : "on" })}>Standing Always-Open Picks</button>
        <p className="w-full text-sm text-soft">{f.standing === "auto" ? "Standing picks appear by themselves on quiet weekends." : <button className="py-2 underline" onClick={() => set({ standing: "auto" })}>Go back to automatic</button>}</p>
      </Group>
    </Dialog>
  );
}
