/** All calendar logic is in US Eastern, wherever the server or the visitor is. */
export const TZ = "America/New_York";
const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

function parts(d: Date) {
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, h: +p.hour, m: +p.minute, s: +p.second };
}
export const dayKey = (d: Date | string) => parts(new Date(d)).day;
export const etMinutes = (d: Date | string) => { const p = parts(new Date(d)); return p.h * 60 + p.m; };

/** Offset (ms) of ET from UTC at an instant. */
function offsetAt(ms: number) {
  const p = parts(new Date(ms));
  return Date.parse(`${p.day}T${String(p.h).padStart(2, "0")}:${String(p.m).padStart(2, "0")}:${String(p.s).padStart(2, "0")}Z`) - Math.floor(ms / 1000) * 1000;
}
/** ET wall-clock time -> instant. */
export function etToDate(day: string, time = "00:00"): Date {
  const wall = Date.parse(`${day}T${time.length === 5 ? time + ":00" : time}Z`);
  let guess = wall - offsetAt(wall);
  guess = wall - offsetAt(guess);
  return new Date(guess);
}
/** Accepts ISO with offset/Z, or a naive local time that is read as ET. */
export function parseTime(s: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/.exec(s.trim());
  if (!m) return null;
  // Reject impossible dates such as Feb 30, which Date would silently roll over.
  const check = new Date(`${m[1]}T00:00:00Z`);
  if (isNaN(+check) || check.toISOString().slice(0, 10) !== m[1]) return null;
  const d = m[3] ? new Date(s.trim().replace(" ", "T")) : etToDate(m[1], m[2]);
  return isNaN(+d) ? null : d;
}
export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** 0 = Sunday */
export const dow = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
export interface Range { from: string; to: string }
export function daysIn(r: Range, max = 60) {
  const out: string[] = [];
  for (let d = r.from; d <= r.to && out.length < max; d = addDays(d, 1)) out.push(d);
  return out;
}
const RANGE_RE = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/;
export const isCustomRange = (s: string) => RANGE_RE.test(s);

export function resolveRange(id: string, now: Date): Range {
  const today = dayKey(now);
  const custom = RANGE_RE.exec(id);
  if (custom) return custom[1] <= custom[2] ? { from: custom[1], to: custom[2] } : { from: custom[2], to: custom[1] };
  const w = dow(today);
  const sunday = addDays(today, (7 - w) % 7);
  switch (id) {
    case "today": return { from: today, to: today };
    case "tomorrow": return { from: addDays(today, 1), to: addDays(today, 1) };
    case "week": return { from: today, to: sunday };
    case "next-weekend": return { from: addDays(sunday, 5), to: addDays(sunday, 7) };
    default: { // weekend: the coming Fri–Sun, or what is left of the current one
      const friday = addDays(sunday, -2);
      return { from: friday > today ? friday : today, to: sunday };
    }
  }
}

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, ...o });
const timeF = f({ hour: "numeric", minute: "2-digit" });
const dayF = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
const longF = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
export const fmtTime = (d: string | Date) => timeF.format(new Date(d)).replace(":00", "").replace(/\u202f/g, " ");
export const fmtDay = (day: string) => dayF.format(new Date(`${day}T12:00:00Z`));
export const fmtDayLong = (day: string) => longF.format(new Date(`${day}T12:00:00Z`));

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Last ET calendar day an event belongs to; a show ending at 1 AM still belongs to the night it began. */
export function lastDay(start: string, end: string | null) {
  const s = dayKey(start);
  if (!end) return s;
  const e = dayKey(new Date(+new Date(end) - 4 * 3600_000));
  return e > s ? e : s;
}
export function fmtWhen(e: { startTime: string | null; endTime: string | null; allDay: boolean }) {
  if (!e.startTime) return "";
  const s = dayKey(e.startTime), l = lastDay(e.startTime, e.endTime);
  const days = s === l ? fmtDay(s) : `${fmtDay(s)} – ${fmtDay(l)}`;
  if (e.allDay) return `${days} · All day`;
  return `${days} · ${fmtTime(e.startTime)}${e.endTime ? `–${fmtTime(e.endTime)}` : ""} ET`;
}

/** Nap-friendly windows an event falls in: where it starts, plus any window it covers for an hour or more. */
export function deriveWindows(start: Date, end: Date | null, allDay: boolean): string[] {
  if (allDay) return ["flexible"];
  const s = etMinutes(start);
  const dur = end ? Math.max(0, (+end - +start) / 60_000) : 0;
  const e = s + dur;
  const W: [string, number, number][] = [["morning", 0, 780], ["early-afternoon", 780, 900], ["late-afternoon", 900, 1080], ["evening", 1080, 1680]];
  const out = W.filter(([, a, b]) => (s >= a && s < b) || Math.min(e, b) - Math.max(s, a) >= 60).map(([id]) => id);
  if (dur >= 300) out.push("flexible");
  return out;
}
