"use client";
import { useState } from "react";
import { AGE_GROUPS, CATEGORIES, SETTINGS, TICKET_STATUSES, TOWNS } from "@/lib/constants";

const F = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => <label className="block"><span className="mb-1 block text-sm font-semibold">{label}</span>{children}{hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}</label>;
const Checks = ({ name, label, list }: { name: string; label: string; list: readonly { id: string; label: string }[] }) => <fieldset><legend className="mb-1 text-sm font-semibold">{label}</legend><div className="grid sm:grid-cols-2">{list.map((o) => <label key={o.id} className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name={name} value={o.id} className="size-5 accent-spruce" />{o.label}</label>)}</div></fieldset>;

export function SubmitForm() {
  const [state, setState] = useState<{ done?: string; error?: string; details?: string[]; busy?: boolean }>({});
  if (state.done) return <div role="status" className="rounded-xl bg-mint p-6"><p className="font-display text-xl font-bold">{state.done}</p><button className="btn mt-4" onClick={() => setState({})}>Add another</button></div>;
  return (
    <form className="space-y-5 rounded-xl border border-line bg-card p-5" onSubmit={async (ev) => {
      ev.preventDefault(); setState({ busy: true });
      const d = new FormData(ev.currentTarget); const s = (k: string) => String(d.get(k) ?? "").trim();
      const end = s("end") ? `${s("end") < s("start") ? next(s("date")) : s("date")}T${s("end")}` : null;
      const body = { title: s("title"), town: s("town"), start_time: `${s("date")}T${s("start")}`, end_time: end, venue_name: s("venue"), address: s("address"), indoor_outdoor: s("setting"), is_free: d.get("free") === "on", cost_label: s("cost") || (d.get("free") === "on" ? "Free" : ""), ticket_status: s("tickets"), age_groups: d.getAll("ages"), categories: d.getAll("cats"), description: s("description"), source_url: s("link"), submitter_name: s("name"), submitter_email: s("email"), website: s("website") };
      const res = await fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ error: "Couldn't reach the server. Try again." }));
      setState(res.ok ? { done: res.alreadyListed ? "Good news: that event is already listed." : "Thanks! We'll check it and post it soon." } : { error: res.error, details: res.details });
    }}>
      <F label="Event name"><input name="title" required minLength={3} maxLength={160} className="field" /></F>
      <div className="grid gap-5 sm:grid-cols-3"><F label="Date"><input type="date" name="date" required className="field" /></F><F label="Starts"><input type="time" name="start" required className="field" /></F><F label="Ends"><input type="time" name="end" className="field" /></F></div>
      <div className="grid gap-5 sm:grid-cols-2"><F label="Venue"><input name="venue" required className="field" /></F><F label="Town"><select name="town" required className="field">{TOWNS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></F></div>
      <F label="Street address" hint="Include the ZIP, like 26 E Philadelphia Ave, Boyertown, PA 19512"><input name="address" required minLength={5} className="field" /></F>
      <div className="grid gap-5 sm:grid-cols-2"><F label="Setting"><select name="setting" className="field">{SETTINGS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></F><F label="Tickets"><select name="tickets" className="field">{TICKET_STATUSES.filter((t) => t.id !== "sold_out").map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></F></div>
      <div className="grid items-end gap-5 sm:grid-cols-2"><F label="Cost" hint="Like $12 adults, $6 kids"><input name="cost" maxLength={160} className="field" /></F><label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="free" className="size-5 accent-spruce" />It&apos;s free</label></div>
      <Checks name="ages" label="Who is it good for?" list={AGE_GROUPS} /><Checks name="cats" label="What kind of event?" list={CATEGORIES} />
      <F label="What is it like?" hint="Parking, seating, how long it takes, stroller access"><textarea name="description" required minLength={10} maxLength={1200} rows={4} className="field py-2" /></F>
      <F label="Event page or Facebook link"><input type="url" name="link" className="field" placeholder="https://" /></F>
      <div className="grid gap-5 sm:grid-cols-2"><F label="Your name"><input name="name" required autoComplete="name" className="field" /></F><F label="Your email" hint="Only used to check details"><input type="email" name="email" required autoComplete="email" className="field" /></F></div>
      <div className="absolute -left-[999rem]" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state.error && <div role="alert" className="rounded-lg bg-red/10 p-3 text-red"><p className="font-semibold">{state.error}</p><ul className="list-disc pl-5 text-sm">{state.details?.map((d) => <li key={d}>{d}</li>)}</ul></div>}
      <button className="btn btn-main w-full" disabled={state.busy}>{state.busy ? "Sending…" : "Send for review"}</button>
    </form>
  );
}
const next = (day: string) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
