"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { orderAction } from "@/app/staff/actions";

/*
 * The buttons on an order. This only decides which buttons to SHOW. The
 * server (and the database function behind it) decides what is ALLOWED, so
 * hiding a button here is about tidiness, not security.
 *
 * We send the status the person is looking at ("expectedStatus"). If someone
 * else changed the order a second ago, the server refuses instead of acting
 * on an order that no longer looks like this screen.
 */

const NEXT: Record<string, { action: string; label: string } | undefined> = {
  paid: { action: "accept", label: "Accept order" },
  accepted: { action: "start", label: "Start making it" },
  preparing: { action: "send", label: "Send out for delivery" },
  out_for_delivery: { action: "deliver", label: "Mark as delivered" },
};
// Pickup orders: no rider. Ready on the shelf, then the customer collects it.
const NEXT_PICKUP: Record<string, { action: string; label: string } | undefined> = {
  ...NEXT,
  preparing: { action: "ready", label: "Mark ready for pickup" },
  out_for_delivery: undefined,
  ready_for_pickup: { action: "collect", label: "Mark as collected" },
};
const CAN_REJECT = ["paid", "accepted", "preparing"];
const CAN_UNDO = ["accepted", "preparing", "out_for_delivery", "delivered", "ready_for_pickup", "collected", "rejected"];

type Panel = null | "send" | "reject";

export function OrderActions({
  orderId,
  status,
  paymentStatus,
  isOwner,
  reference,
  pickup,
}: {
  pickup: boolean;
  orderId: string;
  status: string;
  paymentStatus: string;
  isOwner: boolean;
  reference: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [panel, setPanel] = useState<Panel>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [reason, setReason] = useState("");
  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");

  function run(action: string, extra: { reason?: string; riderName?: string; riderPhone?: string } = {}) {
    setMessage(null);
    start(async () => {
      const r = await orderAction({ orderId, action, expectedStatus: status, ...extra });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) setPanel(null);
      router.refresh(); // show the new status (or what someone else changed)
    });
  }

  const next = (pickup ? NEXT_PICKUP : NEXT)[status];
  const refundDue = status === "rejected" && paymentStatus === "paid";
  const big = "w-full rounded-full py-3.5 text-base font-bold disabled:opacity-60";

  return (
    <section className="space-y-2 rounded-[14px] bg-white p-4 shadow-sm">
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`rounded-[10px] p-3 text-sm ${message.ok ? "bg-[#e8f6ee] text-[#1f5a3a]" : "bg-[#fff1f8] text-brand-dark"}`}
        >
          {message.text}
        </p>
      )}

      {next && panel === null && (
        <button
          disabled={pending}
          onClick={() => (next.action === "send" ? setPanel("send") : run(next.action))}
          className={`${big} bg-brand text-white`}
        >
          {pending ? "Saving..." : next.label}
        </button>
      )}

      {panel === "send" && (
        <div className="space-y-2">
          <p className="font-semibold">Who is taking it?</p>
          <input
            value={riderName}
            onChange={(e) => setRiderName(e.target.value)}
            placeholder="Rider's name"
            maxLength={60}
            className="w-full rounded-[10px] border border-line px-3 py-3 text-base"
          />
          <input
            value={riderPhone}
            onChange={(e) => setRiderPhone(e.target.value)}
            placeholder="Rider's phone number"
            type="tel"
            maxLength={20}
            className="w-full rounded-[10px] border border-line px-3 py-3 text-base"
          />
          <p className="text-xs text-muted">The customer will see the rider&apos;s name and number on their tracking page.</p>
          <button disabled={pending} onClick={() => run("send", { riderName, riderPhone })} className={`${big} bg-brand text-white`}>
            {pending ? "Saving..." : "Send out"}
          </button>
          <button onClick={() => setPanel(null)} className="w-full py-2 text-sm text-muted">
            Cancel
          </button>
        </div>
      )}

      {CAN_REJECT.includes(status) && panel === null && (
        <button disabled={pending} onClick={() => setPanel("reject")} className={`${big} border-2 border-line text-ink`}>
          Reject order
        </button>
      )}

      {panel === "reject" && (
        <div className="space-y-2">
          <p className="font-semibold">Why can&apos;t we make it?</p>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            rows={2}
            placeholder="For example: We're out of strawberries today."
            className="w-full rounded-[10px] border border-line px-3 py-2 text-base"
          />
          <p className="text-xs text-muted">The customer sees this. You will then need to refund them in Paystack.</p>
          <button
            disabled={pending}
            onClick={() => run("reject", { reason })}
            className={`${big} bg-[#b00045] text-white`}
          >
            {pending ? "Saving..." : "Reject order"}
          </button>
          <button onClick={() => setPanel(null)} className="w-full py-2 text-sm text-muted">
            Cancel
          </button>
        </div>
      )}

      {refundDue && (
        <div className="space-y-2 rounded-[10px] bg-gold p-3 text-sm text-gold-ink">
          <p className="font-bold">This customer still needs their money back.</p>
          <p>
            The website does not send refunds by itself. Open the Paystack dashboard, go to Transactions, search for{" "}
            <span className="font-mono">{reference}</span>, press Refund and refund the full amount. Then come back and
            press the button below.
          </p>
          <button disabled={pending} onClick={() => run("mark_refunded")} className={`${big} bg-plum text-white`}>
            {pending ? "Saving..." : "I've refunded it in Paystack"}
          </button>
        </div>
      )}

      {status === "rejected" && paymentStatus === "refunded" && (
        <p className="text-sm text-muted">Refunded. Nothing more to do.</p>
      )}
      {status === "delivered" && <p className="text-sm text-muted">Delivered. Nothing more to do.</p>}
      {status === "collected" && <p className="text-sm text-muted">Collected. Nothing more to do.</p>}

      {isOwner && CAN_UNDO.includes(status) && paymentStatus !== "refunded" && panel === null && (
        <button
          disabled={pending}
          onClick={() => {
            if (confirm("Undo the last step on this order?")) run("undo");
          }}
          className="w-full py-2 text-sm font-semibold text-muted underline"
        >
          Undo last step (owner only)
        </button>
      )}
    </section>
  );
}
