import { eq } from "drizzle-orm";
import { db, subscribers, type DigestPrefs } from "./db";
import { DEFAULTS, comingUp, needsBooking, openOn, runFilters } from "./filters";
import { listPublished } from "./repo";
import { siteUrl, SITE_NAME } from "./site";
import { townOf } from "./constants";
import { fmtDay, fmtDayLong, fmtWhen, resolveRange, type Range } from "./time";
import type { EventView } from "./types";

export const mailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.DIGEST_FROM;
const h = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface Mail { from: string; to: string; subject: string; html: string; headers?: Record<string, string> }
async function resend(path: string, body: unknown, idempotencyKey?: string) {
  const res = await fetch(`https://api.resend.com${path}`, {
    method: "POST", signal: AbortSignal.timeout(15000), body: JSON.stringify(body),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
const shell = (body: string, foot: string) => `<!doctype html><html><body style="margin:0;background:#f3f5f1;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#16241f"><div style="max-width:560px;margin:0 auto;padding:24px 16px">${body}<p style="font-size:12px;color:#5b6a63;margin-top:32px;line-height:1.6">${foot}${process.env.DIGEST_POSTAL_ADDRESS ? `<br>${h(process.env.DIGEST_POSTAL_ADDRESS)}` : ""}</p></div></body></html>`;

export const sendConfirm = (email: string, token: string) => resend("/emails", {
  from: process.env.DIGEST_FROM, to: email, subject: `Confirm your ${SITE_NAME} weekend email`,
  html: shell(`<h1 style="font-size:22px">One tap to confirm</h1><p>You asked for a weekend email covering Boyertown, Gilbertsville and Pottstown.</p><p><a href="${siteUrl()}/digest?confirm=${token}" style="background:#1d5a48;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">Confirm my email</a></p>`, "If this wasn't you, ignore this message. You won't hear from us again."),
} satisfies Omit<Mail, "from"> & { from?: string });

const item = (range: Range) => (e: EventView) => `<tr><td style="padding:12px 0;border-top:1px solid #d6ddd6"><a href="${siteUrl()}/events/${e.slug}" style="font-weight:700;font-size:16px;color:#16241f">${h(e.title)}</a><br><span style="font-size:14px;color:#41504a">${h(e.isStanding ? [openOn(e, range), e.hoursNote].filter(Boolean).join(". ") : fmtWhen(e))}<br>${h(e.venueName)}, ${townOf(e.town).label} · ${h(e.costLabel)}</span></td></tr>`;
const table = (events: EventView[], range: Range) => `<table role="presentation" width="100%" cellspacing="0">${events.map(item(range)).join("")}</table>`;

export function renderDigest(all: EventView[], prefs: DigestPrefs, token: string, now: Date) {
  const f = { ...DEFAULTS, towns: prefs.towns, ages: prefs.ages, windows: prefs.windows, xcats: prefs.hideLibrary ? ["library"] : [] };
  const r = runFilters(all, f, {}, now);
  const ahead = comingUp(all, f, {}, now).filter(needsBooking).slice(0, 4);
  const h2 = (s: string) => `<h2 style="font-size:17px;margin:28px 0 8px">${h(s)}</h2>`;
  const body = `<h1 style="font-size:24px;margin:0 0 4px">This weekend, ${fmtDay(r.range.from)} – ${fmtDay(r.range.to)}</h1><p style="margin:0;color:#41504a">Boyertown, Gilbertsville and Pottstown</p>`
    + r.days.map((d) => h2(fmtDayLong(d.day)) + table(d.events, r.range)).join("")
    + (r.standing.length ? h2(r.special.length ? "Always open, good backups" : "No one-time events match this weekend. These are open:") + table(r.standing.slice(0, 5), r.range) : "")
    + (ahead.length ? h2("Book ahead") + table(ahead, r.range) : "");
  const unsub = `${siteUrl()}/digest?unsubscribe=${token}`;
  return { count: r.special.length + r.standing.length, subject: r.special.length ? `${r.special.length} thing${r.special.length > 1 ? "s" : ""} to do this weekend` : "A quiet weekend: what's open", html: shell(body, `You signed up at ${siteUrl()}. <a href="${unsub}">Unsubscribe</a>`) };
}
/** Safe to press twice: each subscriber gets one email per weekend. */
export async function sendDigest(now = new Date()) {
  const weekend = resolveRange("weekend", now).to;
  const all = await listPublished();
  const people = (await db().select().from(subscribers)).filter((s) => s.confirmedAt && s.lastDigest !== weekend);
  let sent = 0; const failed: string[] = [];
  for (const s of people) {
    const d = renderDigest(all, s.prefs, s.token, now);
    if (!d.count) continue;
    try {
      await resend("/emails", { from: process.env.DIGEST_FROM, to: s.email, subject: d.subject, html: d.html,
        headers: { "List-Unsubscribe": `<${siteUrl()}/api/unsubscribe?token=${s.token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }, `${s.id}-${weekend}`);
      await db().update(subscribers).set({ lastDigest: weekend }).where(eq(subscribers.id, s.id));
      sent++;
    } catch (e) { failed.push((e as Error).message); }
    await new Promise((r) => setTimeout(r, 550)); // Resend allows 2 requests a second
  }
  return { sent, failed: failed.length, error: failed[0] };
}
