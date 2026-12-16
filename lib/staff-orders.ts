/** Shared wording and rules for the staff pages. Plain words: Mum and the manager use this. */

import { connection } from "next/server";

export const OVERDUE_MINUTES = 15;

export const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Waiting for payment",
  paid: "New, needs accepting",
  accepted: "Accepted",
  preparing: "Being made",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  ready_for_pickup: "Ready for pickup",
  collected: "Collected",
  rejected: "Rejected",
  expired: "Not paid (expired)",
  cancelled: "Not paid (cancelled)",
};

export const TABS = {
  new: { label: "New", statuses: ["paid"] },
  active: { label: "In progress", statuses: ["accepted", "preparing", "out_for_delivery", "ready_for_pickup"] },
  done: { label: "Done", statuses: ["delivered", "collected", "rejected"] },
} as const;
export type Tab = keyof typeof TABS;

/** Minutes since a time, for "paid 12 min ago". */
export function minutesSince(iso: string | null, now: number): number {
  return iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000)) : 0;
}

export function ago(mins: number): string {
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} hr ${mins % 60} min ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

/** Short wait for a pill: "18 min", "2 hr 5 min", "3 days". */
export function waited(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} hr ${mins % 60} min`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? "" : "s"}`;
}

export function isOverdue(o: { status: string; paid_at: string | null }, now: number): boolean {
  return o.status === "paid" && minutesSince(o.paid_at, now) >= OVERDUE_MINUTES;
}

/**
 * "Now", read once per server request. Staff pages are Server Components that
 * render once per request (and again on each 20-second refresh), so reading
 * the clock here is safe; the lint rule against it is aimed at browser
 * components that re-render many times.
 *
 * `await connection()` tells Next this value belongs to the request, so it is
 * never baked into a prerendered page. Without it Next 16 (cacheComponents)
 * reports "encountered Date.now() while prerendering".
 */
export async function requestTime(): Promise<number> {
  await connection();
  return Date.now();
}
