/**
 * Opening hours, worked out in Lagos time (Africa/Lagos, UTC+1, no daylight saving).
 *
 * Pure functions: no database, no React. The same code runs in the browser
 * (to show "Closed" and the date picker) and on the server (to CHECK the
 * customer's choice), so the two can never disagree about the rules.
 *
 * Rules (decided 2026-12-12):
 * - Outside opening hours the site says CLOSED and "as soon as possible"
 *   delivery is not offered, but customers can still schedule a delivery for
 *   an open day.
 * - Scheduling window: open days within the next SCHEDULE_DAYS days.
 * - No same-day cutoff time (the old "order by 2pm" line was placeholder text).
 */

export const SCHEDULE_DAYS = 14;

export type DayHours = {
  day: number; // 0 = Sunday ... 6 = Saturday
  isOpen: boolean;
  opensAt: string | null; // "10:00"
  closesAt: string | null; // "17:00"
};

type LagosNow = { ymd: string; day: number; minutes: number };

const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** What date, weekday and time it is in Lagos at this moment. */
export function lagosNow(now: Date): LagosNow {
  const p = Object.fromEntries(parts.formatToParts(now).map((x) => [x.type, x.value]));
  return {
    ymd: `${p.year}-${p.month}-${p.day}`,
    day: WEEKDAYS.indexOf(p.weekday),
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

function hoursFor(hours: DayHours[], day: number) {
  const h = hours.find((x) => x.day === day);
  return h && h.isOpen && h.opensAt && h.closesAt ? h : null;
}

/** "2026-12-13" + 1 day -> "2026-12-14". Uses UTC noon so no timezone can shift the date. */
function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const dayOf = (ymd: string) => new Date(`${ymd}T12:00:00Z`).getUTCDay();

export function isOpenNow(hours: DayHours[], now: Date): boolean {
  const t = lagosNow(now);
  const h = hoursFor(hours, t.day);
  return !!h && t.minutes >= toMinutes(h.opensAt!) && t.minutes < toMinutes(h.closesAt!);
}

/** When do we open next? null if no open day is set at all. */
export function nextOpening(hours: DayHours[], now: Date): { ymd: string; opensAt: string } | null {
  const t = lagosNow(now);
  for (let i = 0; i <= 7; i++) {
    const ymd = addDays(t.ymd, i);
    const h = hoursFor(hours, dayOf(ymd));
    if (!h) continue;
    if (i === 0 && t.minutes >= toMinutes(h.opensAt!)) continue; // today's opening has passed
    return { ymd, opensAt: h.opensAt! };
  }
  return null;
}

/**
 * Dates a customer can schedule delivery for, earliest first.
 * - Today counts only if we haven't opened yet today (e.g. 8am on a Monday).
 *   While we're open, "as soon as possible" covers today.
 * - Then every open day up to SCHEDULE_DAYS days ahead.
 */
export function scheduleDates(hours: DayHours[], now: Date): string[] {
  const t = lagosNow(now);
  const out: string[] = [];
  for (let i = 0; i <= SCHEDULE_DAYS; i++) {
    const ymd = addDays(t.ymd, i);
    const h = hoursFor(hours, dayOf(ymd));
    if (!h) continue;
    if (i === 0 && t.minutes >= toMinutes(h.opensAt!)) continue;
    out.push(ymd);
  }
  return out;
}

/** "2026-12-14" -> "Monday 14 December" */
export function formatDate(ymd: string): string {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-NG", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** "10:00" -> "10am", "17:30" -> "5:30pm" */
export function formatTime(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 || 12;
  return m ? `${h12}:${String(m).padStart(2, "0")}${suffix}` : `${h12}${suffix}`;
}

/** "We open again Monday 14 December at 10am." (or "today at 10am") */
export function reopenText(hours: DayHours[], now: Date): string {
  const next = nextOpening(hours, now);
  if (!next) return "Message us on WhatsApp to order.";
  const today = lagosNow(now).ymd;
  const when =
    next.ymd === today ? "today" : next.ymd === addDays(today, 1) ? "tomorrow" : formatDate(next.ymd);
  return `We open again ${when} at ${formatTime(next.opensAt)}.`;
}
