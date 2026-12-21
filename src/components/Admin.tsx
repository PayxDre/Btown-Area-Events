"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AGE_GROUPS, CATEGORIES, SETTINGS, STATUSES, TICKET_STATUSES, TIME_WINDOWS, TOWNS } from "@/lib/constants";
import { DAY_NAMES, dayKey, etMinutes, fmtDay, fmtWhen } from "@/lib/time";
import type { EventView } from "@/lib/types";
import { Dialog } from "./Dialog";
import { TownPill } from "./EventCard";

export interface AdminEvent extends EventView { publishState: string; needsReview: boolean; origin: string; submitterName: string | null; submitterEmail: string | null; lockedFields: string[] }
const send = (url: string, method: string, body?: unknown) => fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ error: "Couldn't reach the server" }));
const local = (d: string | null) => { if (!d) return ""; const m = etMinutes(d); return `${dayKey(d)}T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const TABS = ["Review", "Upcoming", "Standing", "Rejected", "Digest"] as const;

export function AdminApp({ events }: { events: AdminEvent[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Review");
  const [edit, setEdit] = useState<AdminEvent | "new" | "new-standing" | null>(null);
  const [err, setErr] = useState("");
  const groups: Record<string, AdminEvent[]> = {
    Review: events.filter((e) => e.publishState === "pending" || (e.needsReview && e.publishState === "published")),
    Upcoming: events.filter((e) => e.publishState === "published" && !e.isStanding), Standing: events.filter((e) => e.isStanding && e.publishState !== "rejected"), Rejected: events.filter((e) => e.publishState === "rejected"),
  };
  const act = async (id: string, body: unknown) => { const r = await send(`/api/admin/events/${id}`, "PATCH", body); setErr(r.error ?? ""); router.refresh(); };
  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center gap-2"><h1 className="mr-auto text-2xl font-bold">Admin</h1><button className="btn" onClick={() => setEdit("new")}>New event</button><button className="btn" onClick={() => setEdit("new-standing")}>New standing spot</button><button className="btn" onClick={async () => { await send("/api/admin/session", "DELETE"); router.refresh(); }}>Sign out</button></div>
      <div className="no-bar mb-5 flex gap-2 overflow-x-auto">{TABS.map((t) => <button key={t} className="chip" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}{groups[t] ? ` (${groups[t].length})` : ""}</button>)}</div>
      {err && <p role="alert" className="mb-3 text-red">{err}</p>}
      {tab === "Digest" ? <DigestTab /> : groups[tab].length ? <ul className="divide-y divide-line rounded-xl border border-line bg-card">{groups[tab].map((e) => (
        <li key={e.id} className="flex flex-wrap items-start gap-3 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {e.imageUrl ? <img src={e.imageUrl} alt="" className="h-16 w-24 rounded object-cover" /> : <div className="grid h-16 w-24 place-items-center rounded bg-paper text-xs text-soft">No photo</div>}
          <div className="min-w-60 flex-1 space-y-1 text-sm"><p className="text-base font-bold">{e.title}</p><p><TownPill town={e.town} /> {e.isStanding ? e.hoursNote : fmtWhen(e)}</p><p className="text-soft">{e.venueName}, {e.address} · {e.costLabel}</p>
            <p className="text-soft">{e.origin === "submission" ? `Submitted by ${e.submitterName} (${e.submitterEmail})` : `From: ${e.origin}`} · {e.status}{e.needsReview ? " · changed by the scout, please check" : ""}{e.lockedFields.length ? ` · ${e.lockedFields.length} field(s) locked by your edits` : ""}</p>
            <p>{e.description}</p>{e.sourceUrl && <a className="font-semibold underline" href={e.sourceUrl} target="_blank" rel="noopener noreferrer">Source</a>}</div>
          <div className="flex flex-wrap gap-2">
            {(e.publishState !== "published" || e.needsReview) && <button className="btn btn-main" onClick={() => act(e.id, { publish_state: "published" })}>{e.publishState === "published" ? "Looks good" : "Approve"}</button>}
            <button className="btn" onClick={() => setEdit(e)}>Edit</button>
            <button className="btn" aria-pressed={e.editorsPick} onClick={() => act(e.id, { editors_pick: !e.editorsPick })}>{e.editorsPick ? "Remove pick" : "Editor's Pick"}</button>
            {e.publishState !== "rejected" && <button className="btn text-red" onClick={() => act(e.id, { publish_state: "rejected" })}>{e.publishState === "published" ? "Take down" : "Reject"}</button>}
          </div></li>))}</ul> : <p className="text-soft">Nothing here.</p>}
      {edit && <Editor e={typeof edit === "string" ? null : edit} standing={edit === "new-standing"} onClose={(changed) => { setEdit(null); if (changed) router.refresh(); }} />}
    </main>
  );
}
const F = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="block"><span className="mb-1 block text-sm font-semibold">{label}</span>{children}</label>;
const Sel = ({ name, list, value }: { name: string; list: readonly { id: string; label: string }[]; value?: string }) => <select name={name} defaultValue={value} className="field">{list.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>;
const Multi = ({ name, label, list, value }: { name: string; label: string; list: readonly { id: string; label: string }[]; value: string[] }) => <fieldset><legend className="text-sm font-semibold">{label}</legend><div className="grid grid-cols-2">{list.map((o) => <label key={o.id} className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" name={name} value={o.id} defaultChecked={value.includes(o.id)} />{o.label}</label>)}</div></fieldset>;

function Editor({ e, standing, onClose }: { e: AdminEvent | null; standing: boolean; onClose: (changed: boolean) => void }) {
  const [image, setImage] = useState(e?.imageUrl ?? ""); const [errs, setErrs] = useState<string[]>([]); const [busy, setBusy] = useState(false);
  const isStanding = e?.isStanding ?? standing;
  return (
    <Dialog title={e ? "Edit listing" : isStanding ? "New standing spot" : "New event"} onClose={() => onClose(false)} side>
      <form className="space-y-4 p-5" onSubmit={async (ev) => {
        ev.preventDefault(); setBusy(true);
        const d = new FormData(ev.currentTarget); const s = (k: string) => String(d.get(k) ?? "").trim(); const n = (k: string) => (s(k) ? Number(s(k)) : null);
        const body = { title: s("title"), town: s("town"), start_time: s("start") || null, end_time: s("end") || null, all_day: d.get("all_day") === "on", venue_name: s("venue"), address: s("address"), lat: n("lat"), lng: n("lng"), indoor_outdoor: s("setting"), cost_label: s("cost"), is_free: d.get("free") === "on", price_min: n("price"), age_groups: d.getAll("ages"), categories: d.getAll("cats"), time_windows: d.getAll("windows"), description: s("description"), source_url: s("source") || null, image_url: image || null, image_credit: s("credit") || null, ticket_status: s("tickets"), status: s("status"), sell_out_risk: d.get("risk") === "on", registration_deadline: s("deadline") || null, is_standing: isStanding, open_days: d.getAll("days").map(Number), closed_dates: s("closed") ? s("closed").split(/[\s,]+/) : [], hours_note: s("hours") || null };
        const r = await (e ? send(`/api/admin/events/${e.id}`, "PATCH", { event: body }) : send("/api/admin/events", "POST", body));
        setBusy(false); if (r.errors || r.error) setErrs(r.errors ?? [r.error]); else onClose(true);
      }}>
        <F label="Title"><input name="title" required defaultValue={e?.title} className="field" /></F>
        <div className="grid grid-cols-2 gap-3"><F label="Town"><Sel name="town" list={TOWNS} value={e?.town} /></F><F label="Status"><Sel name="status" list={STATUSES} value={e?.status} /></F></div>
        {isStanding ? <><F label="Hours, as shown"><input name="hours" required defaultValue={e?.hoursNote ?? ""} className="field" placeholder="Tue-Sat 9 AM-4 PM. Closed Sundays" /></F><Multi name="days" label="Open days" list={DAY_NAMES.map((label, i) => ({ id: String(i), label }))} value={(e?.openDays ?? []).map(String)} /><F label="Closed dates (2026-12-25, …)"><input name="closed" defaultValue={e?.closedDates.join(", ")} className="field" /></F></>
          : <><F label="Starts (ET)"><input type="datetime-local" name="start" required defaultValue={local(e?.startTime ?? null)} className="field" /></F><F label="Ends (ET)"><input type="datetime-local" name="end" defaultValue={local(e?.endTime ?? null)} className="field" /></F><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="all_day" defaultChecked={e?.allDay} />All day, or hours unknown</label></>}
        <F label="Venue"><input name="venue" required defaultValue={e?.venueName} className="field" /></F><F label="Address with ZIP"><input name="address" required defaultValue={e?.address} className="field" /></F>
        <div className="grid grid-cols-2 gap-3"><F label="Latitude"><input name="lat" inputMode="decimal" defaultValue={e?.lat ?? ""} className="field" /></F><F label="Longitude"><input name="lng" inputMode="decimal" defaultValue={e?.lng ?? ""} className="field" /></F>
          <F label="Setting"><Sel name="setting" list={SETTINGS} value={e?.setting} /></F><F label="Tickets"><Sel name="tickets" list={TICKET_STATUSES} value={e?.ticketStatus} /></F>
          <F label="Cost, as shown"><input name="cost" required defaultValue={e?.costLabel} className="field" /></F><F label="Usual price per person ($)"><input name="price" inputMode="decimal" defaultValue={e?.priceMin ?? ""} className="field" /></F></div>
        <div className="flex gap-5 text-sm"><label className="flex items-center gap-2"><input type="checkbox" name="free" defaultChecked={e?.isFree} />Free</label><label className="flex items-center gap-2"><input type="checkbox" name="risk" defaultChecked={e?.sellOutRisk} />May sell out</label></div>
        <F label="Book by (ET)"><input type="datetime-local" name="deadline" defaultValue={local(e?.registrationDeadline ?? null)} className="field" /></F>
        <F label="Description"><textarea name="description" required rows={4} defaultValue={e?.description} className="field py-2" /></F>
        <Multi name="ages" label="Good for" list={AGE_GROUPS} value={e?.ageGroups ?? []} /><Multi name="cats" label="Categories" list={CATEGORIES} value={e?.categories ?? []} /><Multi name="windows" label="Time of day (blank = work it out)" list={TIME_WINDOWS} value={e?.timeWindows ?? []} />
        <F label="Source link (no Yelp)"><input type="url" name="source" defaultValue={e?.sourceUrl ?? ""} className="field" /></F>
        <div className="space-y-2"><span className="block text-sm font-semibold">Photo or flyer (real ones only, up to 4 MB)</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image && <img src={image} alt="Current" className="max-h-48 rounded" />}
          <input type="file" accept="image/*" onChange={async (ev) => { const file = ev.target.files?.[0]; if (!file) return; const fd = new FormData(); fd.append("file", file); setBusy(true); const r = await fetch("/api/admin/upload", { method: "POST", body: fd }).then((x) => x.json()).catch(() => ({ error: "Upload failed" })); setBusy(false); if (r.url) setImage(r.url); else setErrs([r.error]); }} />
          {image && <button type="button" className="block text-sm underline" onClick={() => setImage("")}>Remove photo</button>}<F label="Photo credit"><input name="credit" defaultValue={e?.imageCredit ?? ""} className="field" /></F></div>
        {errs.length > 0 && <ul role="alert" className="list-disc rounded bg-red/10 p-3 pl-7 text-sm text-red">{errs.map((x) => <li key={x}>{x}</li>)}</ul>}
        <button className="btn btn-main w-full" disabled={busy}>{busy ? "Working…" : e ? "Save changes" : "Publish"}</button>
      </form>
    </Dialog>
  );
}
function DigestTab() {
  const [d, setD] = useState<{ configured: boolean; subscribers: number; subject: string; html: string } | null>(null); const [msg, setMsg] = useState(""); const [sure, setSure] = useState(false);
  if (!d) return <button className="btn" onClick={async () => setD(await send("/api/admin/digest", "GET"))}>Load this weekend&apos;s preview</button>;
  return <div className="space-y-3"><p><b>Subject:</b> {d.subject} · <b>{d.subscribers}</b> confirmed subscriber(s) as of {fmtDay(dayKey(new Date()))}</p><p className="text-sm text-soft">Preview without personal filters. Each person gets one matching their own.</p>
    <iframe title="Digest preview" sandbox="" srcDoc={d.html} className="h-[32rem] w-full rounded-xl border border-line bg-white" />
    {!d.configured ? <p>Set RESEND_API_KEY and DIGEST_FROM to send.</p> : <button className="btn btn-main" disabled={!d.subscribers || !!msg} onClick={async () => { if (!sure) return setSure(true); setMsg("Sending…"); const r = await send("/api/admin/digest", "POST"); setMsg(r.error && r.sent === undefined ? r.error : `Sent ${r.sent}. Failed ${r.failed}.${r.error ? ` ${r.error}` : ""}`); }}>{sure ? `Yes, email ${d.subscribers} people` : "Send digest"}</button>}{msg && <p role="status">{msg}</p>}</div>;
}
