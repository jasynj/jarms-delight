"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { startCheckout, type CheckoutDetails } from "@/app/checkout/actions";
import { Toast } from "@/components/toast";
import { lastAttempt, rememberAttempt } from "@/lib/checkout-attempt";
import { formatNaira } from "@/lib/money";
import type { DeliveryArea } from "@/lib/store-data";
import { formatDate, isOpenNow, reopenText, scheduleDates, SCHEDULE_DAYS, type DayHours } from "@/lib/store-hours";
import { toInput, usePricedCart } from "@/lib/use-priced-cart";
import { whatsappOrderLink, WHATSAPP_NUMBER } from "@/lib/whatsapp";

const NOT_LISTED = "not-listed";
const DETAILS_KEY = "jarms-checkout-details";
const EMPTY: CheckoutDetails = { name: "", phone: "", email: "", areaId: "", address: "", landmark: "", when: "asap", date: "" };

/** Re-render every minute so "open/closed" flips without a page reload. */
function useNow() {
  const subscribe = useCallback((cb: () => void) => {
    const t = setInterval(cb, 60_000);
    return () => clearInterval(t);
  }, []);
  // Minute precision so the snapshot is stable between ticks.
  const minute = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 60_000), () => 0);
  return useMemo(() => new Date(minute * 60_000), [minute]);
}

/**
 * Delivery only (decided 2026-12-12). Pickup, Zone 8 and unlisted areas go to
 * WhatsApp with the cart typed out.
 *
 * Money safety: this component never decides a price. It shows the server's
 * prices and sends only ids, counts, notes and the form to startCheckout,
 * which prices everything again from the database.
 */
export function CheckoutForm({ hours, areas }: { hours: DayHours[]; areas: DeliveryArea[] }) {
  const { cart, mounted, priced, error, fresh, refresh } = usePricedCart();
  const params = useSearchParams();
  const now = useNow();

  // Keep what they typed if they come back from Paystack (same tab only).
  // Read once when the component starts. The form only shows after `mounted`,
  // so the server's empty version is never compared with this one.
  const [details, setDetails] = useState<CheckoutDetails>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DETAILS_KEY) ?? "null");
      return saved ? { ...EMPTY, ...saved } : EMPTY;
    } catch {
      return EMPTY; // server render (no sessionStorage) or blocked storage
    }
  });
  const [formError, setFormError] = useState<{ message: string; field?: keyof CheckoutDetails } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const payingRef = useRef(false); // a ref updates instantly, so a double click can't slip through
  const hideToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    try {
      sessionStorage.setItem(DETAILS_KEY, JSON.stringify(details));
    } catch {}
  }, [details]);

  const open = mounted && isOpenNow(hours, now);
  const dates = useMemo(() => scheduleDates(hours, now), [hours, now]);
  // Closed? "As soon as possible" isn't offered; default to the first open day.
  const when = open ? details.when : "scheduled";
  const date = dates.includes(details.date) ? details.date : (dates[0] ?? "");

  const area = areas.find((a) => a.id === details.areaId);
  const whatsappOnly = details.areaId === NOT_LISTED || (area !== undefined && area.feeKobo === null);
  const feeKobo = area?.feeKobo ?? null;
  const totalKobo = priced && feeKobo !== null ? priced.subtotalKobo + feeKobo : null;

  const zones = useMemo(() => {
    const m = new Map<string, DeliveryArea[]>();
    for (const a of areas) m.set(a.zone, [...(m.get(a.zone) ?? []), a]);
    return [...m.entries()];
  }, [areas]);

  const set = <K extends keyof CheckoutDetails>(k: K, v: CheckoutDetails[K]) => {
    setDetails((d) => ({ ...d, [k]: v }));
    if (formError?.field === k) setFormError(null);
  };

  if (!mounted || (cart.length > 0 && !priced && !error)) return <p className="py-10 text-muted">Loading your cart...</p>;

  const paymentNotice = <PaymentNotice state={params.get("payment")} />;

  if (cart.length === 0) {
    return (
      <>
        {paymentNotice}
        <div className="py-12 text-center">
          <p className="text-muted">Your cart is empty.</p>
          <Link href="/menu" className="mt-5 inline-flex h-12 items-center rounded-full bg-brand px-6 font-bold text-white hover:bg-brand-dark">
            Browse the menu
          </Link>
        </div>
      </>
    );
  }
  if (error || !priced) {
    return <p role="alert" className="mt-4 rounded-xl bg-[#fff1f8] p-4 text-brand-dark">{error}</p>;
  }

  const blocked = priced.hasProblems || !fresh;

  async function pay() {
    if (payingRef.current) return;
    if (priced!.hasProblems) {
      setToast("Some items in your cart are no longer available. Go back to your cart and remove them.");
      return;
    }
    if (!fresh || totalKobo === null) {
      setToast(totalKobo === null ? "Please choose your delivery area first." : "Updating prices, one moment...");
      return;
    }
    payingRef.current = true;
    setPaying(true);
    setFormError(null);
    try {
      const res = await startCheckout({
        cart: toInput(cart),
        details: { ...details, when, date: when === "scheduled" ? date : "" },
        expectedTotalKobo: totalKobo,
        attemptId: crypto.randomUUID(),
        replacesToken: lastAttempt(),
      });
      if (res.ok) {
        rememberAttempt(res.trackingToken);
        window.location.assign(res.paymentUrl); // off to Paystack; keep the button disabled
        return;
      }
      if (res.kind === "busy") return;
      if (res.kind === "price_changed" || res.kind === "cart") refresh();
      if (res.kind === "cart") setToast(res.message);
      setFormError({ message: res.message, field: res.field });
      if (res.field) document.getElementById(`co-${res.field}`)?.focus();
    } catch {
      setFormError({ message: "We couldn't reach our server. Check your connection and try again." });
    }
    payingRef.current = false;
    setPaying(false);
  }

  const pickupLink = whatsappOrderLink("I'd like to order for PICKUP:", priced.lines);
  const areaName = details.areaId === NOT_LISTED ? "an area that isn't listed" : area?.name;
  const whatsappDeliveryLink = whatsappOrderLink(`I'd like this delivered to ${areaName}:`, priced.lines, [
    details.address && `Address: ${details.address}`,
  ].filter(Boolean) as string[]);

  const payLabel = paying ? "Taking you to Paystack..." : totalKobo !== null ? `Pay ${formatNaira(totalKobo)}` : "Pay";
  const payButton = (className: string) =>
    whatsappOnly ? (
      <a href={whatsappDeliveryLink} className={`items-center justify-center rounded-full bg-[#1f8f4e] font-bold text-white hover:bg-[#187540] ${className}`}>
        Order on WhatsApp
      </a>
    ) : (
      <button
        type="submit"
        disabled={paying}
        aria-disabled={blocked || totalKobo === null}
        className={`items-center justify-center rounded-full font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait ${
          blocked || totalKobo === null ? "cursor-not-allowed bg-[#bdb3b7]" : "bg-brand hover:bg-brand-dark"
        } ${className}`}
      >
        {payLabel}
      </button>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        pay();
      }}
      noValidate
      className="grid items-start gap-8 min-[769px]:grid-cols-[1fr_360px]"
    >
      <div>
        {paymentNotice}

        {!open && (
          <div className="mb-5 rounded-[14px] bg-plum p-4 text-white">
            <p className="font-bold">We&apos;re closed right now.</p>
            <p className="mt-1 text-sm text-pink-100">
              {reopenText(hours, now)} You can still order now and choose a delivery day below.
            </p>
          </div>
        )}

        <a
          href={pickupLink}
          className="mb-6 flex items-center justify-between gap-3 rounded-[14px] border border-line p-4 hover:border-[#1f8f4e]"
        >
          <span>
            <span className="block font-semibold">Want to pick up instead?</span>
            <span className="block text-sm text-muted">We arrange pickups on WhatsApp.</span>
          </span>
          <span className="whitespace-nowrap rounded-full bg-[#1f8f4e] px-4 py-2 text-sm font-bold text-white">Chat on WhatsApp</span>
        </a>

        <h2 className="mb-3 text-lg font-bold">Your details</h2>
        <Field id="name" label="Full name" error={formError}>
          <input id="co-name" autoComplete="name" value={details.name} onChange={(e) => set("name", e.target.value)} className={inputCls} />
        </Field>
        <Field id="phone" label="Phone number" hint="So the rider can call you" error={formError}>
          <input id="co-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" value={details.phone} onChange={(e) => set("phone", e.target.value)} className={inputCls} />
        </Field>
        <Field id="email" label="Email" hint="Paystack sends your receipt here" error={formError}>
          <input id="co-email" type="email" inputMode="email" autoComplete="email" value={details.email} onChange={(e) => set("email", e.target.value)} className={inputCls} />
        </Field>

        <h2 className="mb-3 mt-8 text-lg font-bold">Delivery</h2>
        <Field id="areaId" label="Area" error={formError}>
          <select id="co-areaId" value={details.areaId} onChange={(e) => set("areaId", e.target.value)} className={inputCls}>
            <option value="">Choose your area</option>
            {zones.map(([zone, list]) => (
              <optgroup key={zone} label={list[0].feeKobo === null ? `${zone}: price on WhatsApp` : `${zone}: ${formatNaira(list[0].feeKobo)} delivery`}>
                {list.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={NOT_LISTED}>My area isn&apos;t listed</option>
          </select>
        </Field>

        {whatsappOnly ? (
          <p className="mb-5 rounded-[14px] bg-gold p-4 text-sm text-gold-ink">
            {details.areaId === NOT_LISTED
              ? "No problem. Send us your order on WhatsApp and we'll tell you the delivery price."
              : `Delivery to ${area?.name} is priced on WhatsApp. Send us your order and we'll confirm the price.`}
          </p>
        ) : (
          <>
            <Field id="address" label="Delivery address" error={formError}>
              <textarea id="co-address" autoComplete="street-address" rows={2} value={details.address} onChange={(e) => set("address", e.target.value)} className={`${inputCls} h-auto py-3`} />
            </Field>
            <Field id="landmark" label="Nearest landmark" hint="Optional" error={formError}>
              <input id="co-landmark" value={details.landmark} onChange={(e) => set("landmark", e.target.value)} className={inputCls} />
            </Field>

            <fieldset className="mb-5">
              <legend className="mb-2 font-semibold">When?</legend>
              {open && (
                <Choice checked={when === "asap"} onChange={() => set("when", "asap")} label="As soon as possible" />
              )}
              <Choice checked={when === "scheduled"} onChange={() => set("when", "scheduled")} label="Schedule for a day" />
              {when === "scheduled" && (
                <div className="mt-2">
                  <label htmlFor="co-date" className="sr-only">Delivery day</label>
                  <select id="co-date" value={date} onChange={(e) => set("date", e.target.value)} className={inputCls}>
                    {dates.map((d) => (
                      <option key={d} value={d}>
                        {formatDate(d)}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-sm text-muted">Open days in the next {SCHEDULE_DAYS} days.</p>
                </div>
              )}
              {(formError?.field === "when" || formError?.field === "date") && (
                <p className="mt-1 text-sm font-semibold text-brand-dark">{formError.message}</p>
              )}
            </fieldset>
          </>
        )}
      </div>

      {/* Order summary: sticky on desktop, under the form on phones. */}
      <aside className={`rounded-[14px] bg-offwhite p-4 min-[769px]:sticky min-[769px]:top-24 ${fresh ? "" : "opacity-60"}`} aria-busy={!fresh}>
        <h2 className="mb-2 text-lg font-bold">Your order</h2>
        <ul className="divide-y divide-line">
          {priced.lines.map((l) => (
            <li key={l.key} className={`py-2 text-sm ${l.problem ? "opacity-60 grayscale" : ""}`}>
              <div className="flex justify-between gap-2">
                <span className={l.problem ? "line-through" : "font-semibold"}>
                  {l.qty} × {l.name} {l.label}
                </span>
                <span className="whitespace-nowrap">{formatNaira(l.lineTotalKobo)}</span>
              </div>
              {l.toppings.length > 0 && <p className="text-muted">+ {l.toppings.map((t) => `${t.count} ${t.name}`).join(", ")}</p>}
              {l.note && <p className="break-words italic text-muted">Note: {l.note}</p>}
              {l.problem && <p className="font-semibold text-brand-dark">{l.problem}</p>}
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd>{formatNaira(priced.subtotalKobo)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Delivery</dt>
            <dd>{feeKobo !== null ? formatNaira(feeKobo) : whatsappOnly ? "On WhatsApp" : "Choose your area"}</dd>
          </div>
          {totalKobo !== null && !whatsappOnly && (
            <div className="flex justify-between pt-1 text-base font-bold">
              <dt>Total</dt>
              <dd>{formatNaira(totalKobo)}</dd>
            </div>
          )}
        </dl>
        {priced.hasProblems && (
          <p className="mt-3 text-sm font-semibold text-brand-dark">
            Some items are no longer available.{" "}
            <Link href="/cart" className="underline">
              Fix your cart
            </Link>{" "}
            to pay.
          </p>
        )}

        {formError && !formError.field && (
          <p role="alert" className="mt-3 text-sm font-semibold text-brand-dark">{formError.message}</p>
        )}
        {payButton("mt-4 hidden h-[54px] w-full text-[17px] min-[769px]:flex")}
        <p className="mt-2 text-center text-xs text-muted">Secure payment by Paystack. You&apos;ll get an email receipt.</p>
      </aside>

      {/* Phones: Pay bar fixed to the bottom, within thumb reach. */}
      <div className="fixed inset-x-0 bottom-0 z-[5] border-t border-line bg-white px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5 min-[769px]:hidden">
        {payButton("flex h-[54px] w-full text-[17px]")}
      </div>
      <div aria-hidden className="h-[60px] min-[769px]:hidden" />

      <Toast message={toast} onDone={hideToast} />
    </form>
  );
}

const inputCls =
  "h-12 w-full rounded-xl border border-line bg-white px-3 text-base focus:outline-2 focus:outline-offset-2 focus:outline-brand";

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: keyof CheckoutDetails;
  label: string;
  hint?: string;
  error: { message: string; field?: keyof CheckoutDetails } | null;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <label htmlFor={`co-${id}`} className="mb-1.5 block font-semibold">
        {label} {hint && <small className="font-normal text-muted">{hint}</small>}
      </label>
      {children}
      {error?.field === id && (
        <p role="alert" className="mt-1 text-sm font-semibold text-brand-dark">
          {error.message}
        </p>
      )}
    </div>
  );
}

function Choice({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1.5">
      <input type="radio" name="when" checked={checked} onChange={onChange} className="size-5 accent-brand" />
      {label}
    </label>
  );
}

/** Shown when Paystack sends the customer back without a payment. */
function PaymentNotice({ state }: { state: string | null }) {
  if (!state) return null;
  const text =
    state === "cancelled"
      ? "You closed the payment page, so nothing was charged."
      : state === "problem"
        ? "Something didn't match with this payment, so we didn't confirm it. Please chat with us on WhatsApp before paying again."
        : "Your payment didn't go through, so nothing was charged.";
  return (
    <div role="alert" className="mb-5 rounded-[14px] bg-[#fff1f8] p-4 text-brand-dark">
      <p className="font-bold">Payment not completed</p>
      <p className="mt-1 text-sm">{text} Your cart is still saved.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {state !== "problem" && (
          <a href="#co-name" className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-white">
            Try again
          </a>
        )}
        <a href={`https://wa.me/${WHATSAPP_NUMBER}`} className="rounded-full bg-[#1f8f4e] px-4 py-2 text-sm font-bold text-white">
          Chat on WhatsApp
        </a>
      </div>
    </div>
  );
}
