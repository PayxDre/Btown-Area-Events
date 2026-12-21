"use client";
import { useEffect, useState } from "react";
import { CalendarPlus, Car, Share2, X } from "lucide-react";
import { addDays, dayKey, etMinutes, etToDate, fmtDay, fmtTime } from "@/lib/time";
import type { Drive, EventView } from "@/lib/types";
import { Dialog } from "./Dialog";
import { shareOrCopy } from "./EventDetail";
import { useLocal } from "./store";

const hhmm = (d: string) => { const m = etMinutes(d); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const NONE: Record<string, { at?: string; mins?: number }> = {};
/** Two or three stops on one day, with real driving legs between them. */
export function PlanSheet({ events, defaultDay, onRemove, onClear, onClose }: { events: EventView[]; defaultDay: string; onRemove: (id: string) => void; onClear: () => void; onClose: () => void }) {
  const anchor = events.find((e) => e.startTime);
  const [pickedDay, setPickedDay] = useState("");
  const day = pickedDay || (anchor?.startTime ? dayKey(anchor.startTime) : defaultDay);
  const [custom, setCustom] = useLocal("plan-times", NONE);
  const [legs, setLegs] = useState<{ key: string; list: (Drive | null)[] }>({ key: "", list: [] });
  const [note, setNote] = useState("");
  const timed = events.filter((e) => e.startTime && !e.allDay);
  const stops = events.map((e) => {
    // Standing spots default to a slot after the timed stops; everyone can move them.
    const at = custom[e.id]?.at ?? (e.startTime && !e.allDay ? hhmm(e.startTime) : ["10:00", "13:00", "15:30"][events.filter((x) => !timed.includes(x)).indexOf(e)] ?? "10:00");
    const natural = e.startTime && e.endTime && !e.allDay ? Math.round((+new Date(e.endTime) - +new Date(e.startTime)) / 60000) : 90;
    const mins = custom[e.id]?.mins ?? Math.min(natural, 180);
    return { e, at, mins, start: etToDate(day, at), end: new Date(+etToDate(day, at) + mins * 60000) };
  }).sort((a, b) => +a.start - +b.start);
  const key = stops.map((s) => s.e.id).join(",");
  useEffect(() => {
    if (!key.includes(",")) return;
    const c = new AbortController();
    fetch(`/api/drive-legs?ids=${key}`, { signal: c.signal }).then((r) => r.json()).then((d) => setLegs({ key, list: d.legs ?? [] })).catch(() => {});
    return () => c.abort();
  }, [key]);
  const leg = (i: number) => (legs.key === key ? legs.list[i] : undefined);
  const edit = (id: string, p: { at?: string; mins?: number }) => setCustom({ ...custom, [id]: { ...custom[id], ...p } });
  const text = [`Our plan for ${fmtDay(day)}`, ...stops.flatMap((s, i) => [`${fmtTime(s.start)}: ${s.e.title} (${s.e.venueName})`, ...(leg(i) && i < stops.length - 1 ? [`  ${leg(i)!.minutes} min drive`] : [])]), typeof location === "undefined" ? "" : location.origin].join("\n");
  const ics = `/api/ics?${stops.map((s) => `stop=${encodeURIComponent(`${s.e.id}|${day}T${s.at}|${s.mins}`)}`).join("&")}`;
  return (
    <Dialog title="Plan my day" onClose={onClose} side footer={<><button className="btn flex-1" onClick={() => shareOrCopy(text, setNote)}><Share2 className="size-4" aria-hidden />{note || "Share as text"}</button><a className="btn btn-main flex-1" href={ics}><CalendarPlus className="size-4" aria-hidden />Add to calendar</a></>}>
      <div className="p-5">
        <label className="mb-4 flex items-center gap-3 text-sm font-medium">Day<input type="date" className="field" value={day} min={dayKey(new Date())} max={addDays(day, 90)} onChange={(e) => setPickedDay(e.target.value)} /></label>
        <ol>
          {stops.map((s, i) => {
            const next = stops[i + 1], l = leg(i);
            const slack = next && l ? Math.round((+next.start - +s.end) / 60000) - l.minutes : null;
            const wrongDay = !s.e.isStanding && s.e.startTime && dayKey(s.e.startTime) !== day;
            return (
              <li key={s.e.id}>
                <div className="rounded-xl border border-line p-3">
                  <div className="flex items-start justify-between gap-2"><p className="font-bold">{s.e.title}</p><button className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center" aria-label={`Remove ${s.e.title}`} onClick={() => onRemove(s.e.id)}><X className="size-4" aria-hidden /></button></div>
                  <p className="text-sm text-soft">{s.e.venueName}</p>
                  <div className="mt-2 flex gap-2"><label className="flex-1 text-xs text-soft">Arrive<input type="time" className="field" value={s.at} onChange={(e) => e.target.value && edit(s.e.id, { at: e.target.value })} /></label>
                    <label className="flex-1 text-xs text-soft">Stay<select className="field" value={s.mins} onChange={(e) => edit(s.e.id, { mins: Number(e.target.value) })}>{[...new Set([30, 45, 60, 90, 120, 180, s.mins])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${+(m / 60).toFixed(2)} hr`}</option>)}</select></label></div>
                  {wrongDay && <p className="mt-2 text-sm text-red">This event is on {fmtDay(dayKey(s.e.startTime!))}, not the day you picked.</p>}
                  {s.e.isStanding && <p className="mt-2 text-sm text-soft">{s.e.hoursNote}</p>}
                </div>
                {next && <p className="flex items-center gap-2 border-l-2 border-dashed border-line py-3 pl-4 text-sm ml-5"><Car className="size-4" aria-hidden />{l ? `${l.minutes} min · ${l.miles} mi` : "Drive time unavailable"}{slack != null && slack < 0 && <span className="font-semibold text-red">Too tight by {-slack} min</span>}</p>}
              </li>
            );
          })}
        </ol>
        {events.length < 2 && <p className="mt-4 text-sm text-soft">Add one or two more stops to see the drive between them.</p>}
        <button className="mt-4 py-2 text-sm underline" onClick={onClear}>Start over</button>
      </div>
    </Dialog>
  );
}
