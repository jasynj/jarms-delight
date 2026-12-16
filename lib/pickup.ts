/**
 * Pickup places and the days a customer can collect from each, in Lagos time.
 *
 * Pure functions (no database, no React): the browser uses them to show the
 * choices and the server uses the SAME code to check the customer's pick.
 *
 * Each place has its own days and hours (from the pickup_locations table):
 * - Gbagada (our kitchen): Monday to Saturday, 8am to 5pm.
 * - Dominion City, Ikeja: Sunday, 9am to 2pm (Sunday is an assumption to confirm).
 *
 * Order deadline for a pickup day = that day's closing time minus
 * cutoffHours. Gbagada: 1 hour, so same-day pickup can be ordered until 4pm.
 * Dominion City: 21 hours before Sunday 2pm = Saturday 5pm.
 */
import { SCHEDULE_DAYS, formatTime, lagosNow } from "./store-hours";

export type PickupLocation = {
  id: string;
  slug: string | null;
  name: string; // "Dominion City, Ikeja"
  address: string;
  openDays: number[]; // 0 = Sunday ... 6 = Saturday
  opensAt: string; // "09:00"
  closesAt: string; // "14:00"
  cutoffHours: number;
};

/** "2026-12-13" + n days. UTC noon, so no timezone can shift the date. */
function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dayOf = (ymd: string) => new Date(`${ymd}T12:00:00Z`).getUTCDay();

/** Last moment to order for pickup on `ymd`. Lagos is UTC+1 all year (no daylight saving). */
export function orderDeadline(loc: PickupLocation, ymd: string): Date {
  return new Date(Date.parse(`${ymd}T${loc.closesAt}:00+01:00`) - loc.cutoffHours * 3_600_000);
}

/** Days a customer can still choose for this place, earliest first. */
export function pickupDates(loc: PickupLocation, now: Date): string[] {
  const today = lagosNow(now).ymd;
  const out: string[] = [];
  for (let i = 0; i <= SCHEDULE_DAYS; i++) {
    const ymd = addDays(today, i);
    if (!loc.openDays.includes(dayOf(ymd))) continue;
    if (orderDeadline(loc, ymd).getTime() <= now.getTime()) continue;
    out.push(ymd);
  }
  return out;
}

/** "9am to 2pm" */
export function pickupWindow(loc: Pick<PickupLocation, "opensAt" | "closesAt">): string {
  return `${formatTime(loc.opensAt)} to ${formatTime(loc.closesAt)}`;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "Monday to Saturday" / "Sundays" / "Monday, Wednesday" */
export function pickupDaysText(openDays: number[]): string {
  const d = [...openDays].sort((a, b) => a - b);
  if (d.length === 1) return `${DAY_NAMES[d[0]]}s`;
  const consecutive = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  if (consecutive && d.length > 2) return `${DAY_NAMES[d[0]]} to ${DAY_NAMES[d[d.length - 1]]}`;
  return d.map((x) => DAY_NAMES[x]).join(", ");
}
