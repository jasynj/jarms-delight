"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { orderAction } from "@/app/staff/actions";
import { HoldButton } from "@/components/staff/hold-button";
import { formatNaira } from "@/lib/money";
import { canReject, canUndo, nextStep, refundDue as isRefundDue } from "@/lib/order-steps";

/*
 * The buttons on the full order page. Which buttons show comes from
 * lib/order-steps (shared with the tickets on the list). The server (and the
 * database function behind it) decides what is ALLOWED, so hiding a button
 * here is about tidiness, not security.
 *
 * We send the status the person is looking at ("expectedStatus"). If someone
 * else changed the order a second ago, the server refuses instead of acting
 * on an order that no longer looks like this screen.
 */

type Panel = null | "send" | "reject";

export function OrderActions({
  orderId,
  status,
  paymentStatus,
  isOwner,
  reference,
  pickup,
  totalKobo,
}: {
  pickup: boolean;
  totalKobo: number;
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

  const next = nextStep(status, pickup);
  const refundDue = isRefundDue(status, paymentStatus);
  const big = "w-full rounded-full py-3.5 text-base font-bold disabled:opacity-60";

  return (
    <div className="space-y-2">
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
          className={`${big} bg-brand text-white hover:bg-brand-dark`}
        >
          {pending ? "Saving..." : next.action === "accept" ? `${next.label} · ${formatNaira(totalKobo)}` : next.label}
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
            className="w-full rounded-[12px] border border-line px-3 py-3 text-base"
          />
          <input
            value={riderPhone}
            onChange={(e) => setRiderPhone(e.target.value)}
            placeholder="Rider's phone number"
            type="tel"
            maxLength={20}
            className="w-full rounded-[12px] border border-line px-3 py-3 text-base"
          />
          <p className="text-xs text-muted">The customer will see the rider&apos;s name and number on their tracking page.</p>
          <button disabled={pending} onClick={() => run("send", { riderName, riderPhone })} className={`${big} bg-brand text-white hover:bg-brand-dark`}>
            {pending ? "Saving..." : "Send out"}
          </button>
          <button onClick={() => setPanel(null)} className="w-full py-2 text-sm text-muted">
            Cancel
          </button>
        </div>
      )}

      {canReject(status) && panel === null && (
        <button disabled={pending} onClick={() => setPanel("reject")} className={`${big} border border-line text-ink hover:bg-[#faf6f4]`}>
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
            className="w-full rounded-[12px] border border-line px-3 py-2 text-base"
          />
          <p className="text-xs text-muted">The customer sees this. You will then need to refund them in Paystack.</p>
          <HoldButton
            disabled={pending}
            question="Reject this order?"
            onConfirm={() => run("reject", { reason })}
            className={`${big} bg-[#b00045] text-white`}
            fillClassName="bg-[#6e002b]"
          >
            {pending ? "Saving..." : "Hold to reject order"}
          </HoldButton>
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

      {canUndo(status, paymentStatus, isOwner) && panel === null && (
        <HoldButton
          disabled={pending}
          question="Undo the last step on this order?"
          onConfirm={() => run("undo")}
          className="w-full rounded-full border border-line bg-white py-2.5 text-sm font-semibold text-muted disabled:opacity-60"
          fillClassName="bg-flamingo"
        >
          Hold to undo last step (owner only)
        </HoldButton>
      )}
    </div>
  );
}
