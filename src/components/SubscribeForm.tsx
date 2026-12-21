"use client";
import { useState } from "react";
import { AGE_GROUPS, TIME_WINDOWS, labelOf, townOf } from "@/lib/constants";
import type { Filters } from "@/lib/filters";

export function SubscribeForm({ f }: { f: Filters }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const prefs = { towns: f.towns, ages: f.ages, windows: f.windows, hideLibrary: f.xcats.includes("library") };
  const summary = [f.towns.length ? f.towns.map((t) => townOf(t).label).join(" and ") : "all three towns", ...f.ages.map((a) => labelOf(AGE_GROUPS, a)), ...f.windows.map((w) => labelOf(TIME_WINDOWS, w)), ...(prefs.hideLibrary ? ["no storytimes"] : [])].join(", ");
  return (
    <section className="rounded-xl bg-spruce p-6 text-white">
      <h2 className="text-2xl font-bold">Get the weekend by email</h2>
      <p className="mt-1">One email a week, using your current filters: {summary}.</p>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        const res = await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: new FormData(e.currentTarget).get("email"), prefs }) }).then((r) => r.json()).catch(() => ({ error: "Couldn't reach the server. Try again." }));
        setBusy(false); setMsg(res.ok ? { ok: true, text: "Check your inbox and tap the link to confirm." } : { ok: false, text: res.error });
      }}>
        <input name="email" type="email" required autoComplete="email" aria-label="Email address" placeholder="you@example.com" className="field max-w-xs flex-1 text-ink" />
        <button className="btn border-gold bg-gold text-ink" disabled={busy}>{busy ? "Sending…" : "Sign me up"}</button>
      </form>
      {msg && <p role="status" className="mt-3 font-semibold">{msg.text}</p>}
    </section>
  );
}
