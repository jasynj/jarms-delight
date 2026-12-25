"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { orderAction } from "@/app/staff/actions";
import { Pill, type PillTone } from "@/components/staff/pill";
import { HoldButton } from "@/components/staff/hold-button";
import { Sheet, sheetItem } from "@/components/staff/sheet";
import { formatNaira } from "@/lib/money";
import { canReject, canUndo, nextStep, refundDue } from "@/lib/order-steps";

/*
 * One order on the list, shown as a kitchen "ticket": number, customer, what
 * to make, and the next step as one big button. Everything else is behind ⋯.
 *
 * Like the full order page, every button sends the status this ticket is
 * showing ("expectedStatus"). If someone else moved the order a second ago,
 * the server refuses instead of acting on an out-of-date screen.
 */

export type TicketOrder = {
  id: string;
  orderNumber: number;
  status: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  where: string; // "Lekki Phase 1" or "Pickup at Gbagada"
  pickup: boolean;
  totalKobo: number;
  reference: string;
  late: boolean;
  pill: { tone: PillTone; text: string };
  note: string | null; // e.g. "For Saturday 20 December"
  flag: string | null; // payment warning from the database (late, replaced or refunded payment)
  items: { id: string; quantity: number; name: string; toppings: string | null; note: string | null }[];
};

type Extra = { reason?: string; riderName?: string; riderPhone?: string };
type Mode = null | "menu" | "reject" | "refund";

export function OrderTicket({ order: o, isOwner, done }: { order: TicketOrder; isOwner: boolean; done: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<Mode>(null);
  const [rider, setRider] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [reason, setReason] = useState("");
  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  const closeSheet = useCallback(() => setMode(null), []);

  function run(action: string, extra: Extra = {}) {
    setMessage(null);
    start(async () => {
      let r: { ok: boolean; message: string };
      try {
        r = await orderAction({ orderId: o.id, action, expectedStatus: o.status, ...extra });
      } catch {
        r = { ok: false, message: "Couldn't reach the server. Check your connection and try again." };
      }
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) {
        setMode(null);
        setRider(false);
      }
      router.refresh(); // show the new status (or what someone else changed)
    });
  }

  // A long status ("Rejected · NOT refunded yet") gets its own line so it
  // doesn't squeeze the customer's name on a phone.
  const longPill = o.pill.text.length > 16;
  const next = done ? undefined : nextStep(o.status, o.pickup);
  const phoneDigits = o.customerPhone.replace(/\D/g, "");
  const mainBtn =
    "flex-1 rounded-full bg-brand px-4 py-3 text-[15px] font-bold text-white hover:bg-brand-dark disabled:opacity-60";
  const input = "w-full rounded-[12px] border border-line px-3 py-3 text-base";

  return (
    <article
      className={`relative flex w-full flex-col rounded-[16px] bg-white shadow-[0_1px_3px_rgba(43,32,36,0.1)] ${
        o.late ? "ring-2 ring-[#b00045]" : ""
      }`}
    >
      <Link
        href={`/staff/orders/${o.id}`}
        className="flex flex-1 flex-col rounded-t-[16px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <div
          className={`flex items-start justify-between gap-3 rounded-t-[16px] px-4 pt-3.5 pb-3 ${o.late ? "bg-[#fff1f5]" : ""}`}
        >
          <div className="min-w-0 flex-1">
            <p className="text-xl leading-tight font-bold">#{o.orderNumber}</p>
            <p className="text-sm text-muted">
              {o.customerName} · {o.pickup ? <strong className="font-semibold text-ink">{o.where}</strong> : o.where}
            </p>
            {o.note && <p className="mt-0.5 text-xs font-semibold text-[#4b2a8a]">{o.note}</p>}
            {longPill && (
              <p className="mt-1.5">
                <Pill tone={o.pill.tone}>{o.pill.text}</Pill>
              </p>
            )}
          </div>
          {!longPill && <Pill tone={o.pill.tone}>{o.pill.text}</Pill>}
        </div>
        {o.flag && (
          <p
            role="alert"
            className="mx-4 mb-3 rounded-[10px] border-l-4 border-[#b45309] bg-[#fff7e6] px-3 py-2 text-sm text-[#7a3d00]"
          >
            <strong className="block font-bold">Payment warning</strong>
            {o.flag}
          </p>
        )}
        <ul className="flex-1 space-y-1 border-t-2 border-dashed border-line px-4 py-3 text-[15px]">
          {o.items.map((it) => (
            <li key={it.id}>
              <div className="flex gap-2">
                <span className="min-w-[28px] font-extrabold">{it.quantity}×</span>
                <span>{it.name}</span>
              </div>
              {it.toppings && <p className="pl-9 text-xs text-muted">+ {it.toppings}</p>}
              {it.note && (
                <p className="mt-1 ml-9 inline-block rounded-[8px] bg-gold px-2 py-0.5 text-xs font-medium text-gold-ink">
                  Note: {it.note}
                </p>
              )}
            </li>
          ))}
          {o.items.length === 0 && <li className="text-sm text-muted">Open the order to see the items.</li>}
        </ul>
      </Link>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mx-4 mb-1 rounded-[10px] px-3 py-2 text-sm ${
            message.ok ? "bg-[#e8f6ee] text-[#1f5a3a]" : "bg-[#fff1f8] font-semibold text-brand-dark"
          }`}
        >
          {message.text}
        </p>
      )}

      {rider ? (
        <div className="space-y-2 px-4 pt-1 pb-4">
          <p className="font-semibold">Who is taking it?</p>
          <input
            value={riderName}
            onChange={(e) => setRiderName(e.target.value)}
            placeholder="Rider's name"
            aria-label="Rider's name"
            maxLength={60}
            className={input}
          />
          <input
            value={riderPhone}
            onChange={(e) => setRiderPhone(e.target.value)}
            placeholder="Rider's phone number"
            aria-label="Rider's phone number"
            type="tel"
            maxLength={20}
            className={input}
          />
          <p className="text-xs text-muted">The customer will see the rider&apos;s name and number on their tracking page.</p>
          <div className="flex gap-2">
            <button disabled={pending} onClick={() => run("send", { riderName, riderPhone })} className={mainBtn}>
              {pending ? "Saving..." : "Send out"}
            </button>
            <button
              onClick={() => setRider(false)}
              className="rounded-full border border-line px-4 py-3 text-sm font-semibold text-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2 px-4 pt-1 pb-4">
          {next && o.flag && next.action === "accept" ? (
            // A flagged order is never accepted straight from the list: staff
            // open it, read the warning and check Paystack first.
            <Link
              href={`/staff/orders/${o.id}`}
              className="flex-1 rounded-full bg-[#b45309] px-4 py-3 text-center text-[15px] font-bold text-white hover:bg-[#92400e]"
            >
              Check payment first
            </Link>
          ) : next ? (
            <button
              disabled={pending}
              onClick={() => (next.action === "send" ? setRider(true) : run(next.action))}
              className={mainBtn}
            >
              {pending
                ? "Saving..."
                : next.action === "accept"
                  ? `${next.label} · ${formatNaira(o.totalKobo)}`
                  : next.label}
            </button>
          ) : (
            <Link
              href={`/staff/orders/${o.id}`}
              className="flex-1 rounded-full border border-line px-4 py-3 text-center text-[15px] font-semibold text-ink hover:bg-[#faf6f4]"
            >
              Open order
            </Link>
          )}
          <div className="relative">
            <button
              onClick={() => setMode("menu")}
              aria-haspopup="dialog"
              aria-expanded={mode !== null}
              aria-label={`More for order #${o.orderNumber}`}
              className="flex size-12 items-center justify-center rounded-full border border-line text-xl leading-none font-bold text-ink hover:bg-[#faf6f4]"
            >
              ⋯
            </button>
            <Sheet open={mode !== null} onClose={closeSheet} label={`Order #${o.orderNumber}`}>
              <p className="px-3 pt-1 pb-2 text-sm font-bold text-muted">Order #{o.orderNumber}</p>
              {mode === "menu" && (
                <>
                  <Link href={`/staff/orders/${o.id}`} className={sheetItem()}>
                    Open full order
                  </Link>
                  <a href={`tel:${o.customerPhone}`} className={sheetItem()}>
                    Call {o.customerName.split(" ")[0]}
                  </a>
                  <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener noreferrer" className={sheetItem()}>
                    WhatsApp {o.customerName.split(" ")[0]}
                  </a>
                  {refundDue(o.status, o.paymentStatus) && (
                    <button onClick={() => setMode("refund")} className={sheetItem()}>
                      Mark refunded
                    </button>
                  )}
                  {canUndo(o.status, o.paymentStatus, isOwner) && (
                    <HoldButton
                      disabled={pending}
                      question={`Undo the last step on order #${o.orderNumber}?`}
                      onConfirm={() => run("undo")}
                      className={sheetItem()}
                      fillClassName="bg-flamingo"
                    >
                      Hold to undo last step <span className="ml-auto text-xs font-medium text-muted">owner</span>
                    </HoldButton>
                  )}
                  {canReject(o.status) && (
                    <button onClick={() => setMode("reject")} className={sheetItem("text-[#b00045]")}>
                      Reject order
                    </button>
                  )}
                </>
              )}
              {mode === "reject" && (
                <div className="space-y-2 px-3 pb-2">
                  <label htmlFor={`reason-${o.id}`} className="block font-semibold">
                    Why can&apos;t we make it?
                  </label>
                  <textarea
                    id={`reason-${o.id}`}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={200}
                    rows={3}
                    placeholder="For example: We're out of strawberries today."
                    className={input}
                  />
                  <p className="text-xs text-muted">The customer sees this. You will then need to refund them in Paystack.</p>
                  <HoldButton
                    disabled={pending}
                    question={`Reject order #${o.orderNumber}?`}
                    onConfirm={() => run("reject", { reason })}
                    className="w-full rounded-full bg-[#b00045] py-3 font-bold text-white disabled:opacity-60"
                    fillClassName="bg-[#6e002b]"
                  >
                    {pending ? "Saving..." : "Hold to reject order"}
                  </HoldButton>
                  <button onClick={() => setMode("menu")} className="w-full py-2 text-sm font-semibold text-muted">
                    Back
                  </button>
                </div>
              )}
              {mode === "refund" && (
                <div className="space-y-2 px-3 pb-2 text-sm">
                  <p className="font-bold">Refund in Paystack first.</p>
                  <p className="text-muted">
                    The website does not send refunds by itself. In the Paystack dashboard, go to Transactions, search for{" "}
                    <span className="font-mono text-ink">{o.reference}</span>, press Refund and refund the full amount.
                  </p>
                  <button
                    disabled={pending}
                    onClick={() => run("mark_refunded")}
                    className="w-full rounded-full bg-plum py-3 font-bold text-white disabled:opacity-60"
                  >
                    {pending ? "Saving..." : "I've refunded it in Paystack"}
                  </button>
                  <button onClick={() => setMode("menu")} className="w-full py-2 font-semibold text-muted">
                    Back
                  </button>
                </div>
              )}
              {message && !message.ok && mode !== "menu" && (
                <p role="alert" className="mx-3 mb-2 rounded-[10px] bg-[#fff1f8] px-3 py-2 text-sm font-semibold text-brand-dark">
                  {message.text}
                </p>
              )}
            </Sheet>
          </div>
        </div>
      )}
    </article>
  );
}
