/*
 * Which buttons the staff screens SHOW for an order in each status. Shared by
 * the order tickets on the list and the full order page, so both always offer
 * the same steps.
 *
 * This only decides what is shown. The server (app/staff/actions.ts and the
 * database function behind it) decides what is ALLOWED, so a button missing
 * or showing here is tidiness, not security.
 */

export type NextStep = { action: string; label: string };

const NEXT: Record<string, NextStep | undefined> = {
  paid: { action: "accept", label: "Accept" },
  accepted: { action: "start", label: "Start making" },
  preparing: { action: "send", label: "Send out for delivery" },
  out_for_delivery: { action: "deliver", label: "Mark delivered" },
};
// Pickup orders: no rider. Ready on the shelf, then the customer collects it.
const NEXT_PICKUP: Record<string, NextStep | undefined> = {
  ...NEXT,
  preparing: { action: "ready", label: "Mark ready for pickup" },
  out_for_delivery: undefined,
  ready_for_pickup: { action: "collect", label: "Mark collected" },
};

export function nextStep(status: string, pickup: boolean): NextStep | undefined {
  return (pickup ? NEXT_PICKUP : NEXT)[status];
}

const CAN_REJECT = ["paid", "accepted", "preparing"];
const CAN_UNDO = ["accepted", "preparing", "out_for_delivery", "delivered", "ready_for_pickup", "collected", "rejected"];

export const canReject = (status: string) => CAN_REJECT.includes(status);

/** Owner only, and never after the money has gone back. */
export const canUndo = (status: string, paymentStatus: string, isOwner: boolean) =>
  isOwner && CAN_UNDO.includes(status) && paymentStatus !== "refunded";

/** Rejected but the customer still has not had their money back. */
export const refundDue = (status: string, paymentStatus: string) => status === "rejected" && paymentStatus === "paid";
