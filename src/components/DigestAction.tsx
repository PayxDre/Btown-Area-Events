"use client";
import { useState } from "react";
const COPY = { confirm: { h: "Confirm your weekend email", b: "Confirm", done: "You're in. The next weekend email will come to you." }, unsubscribe: { h: "Stop the weekend email?", b: "Unsubscribe", done: "You're unsubscribed and your address is deleted." } };
/** A button, not an automatic action: mail scanners open links by themselves. */
export function DigestAction({ token, kind }: { token: string; kind: keyof typeof COPY }) {
  const [msg, setMsg] = useState(""); const c = COPY[kind];
  return <div><h1 className="mb-4 text-2xl font-bold">{msg || c.h}</h1>{!msg && <button className="btn btn-main" onClick={async () => { const r = await fetch(`/api/${kind}?token=${encodeURIComponent(token)}`, { method: "POST" }).then((x) => x.json()).catch(() => ({ error: "Couldn't reach the server. Try again." })); setMsg(r.ok ? c.done : r.error); }}>{c.b}</button>}</div>;
}
