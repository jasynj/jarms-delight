"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { confirmCheckout, startCheckout, type CheckoutDetails } from "@/app/checkout/actions";
import { AddressSearch } from "@/components/address-search";
import { PaystackTrust } from "@/components/paystack-trust";
import { Toast } from "@/components/toast";
import { lastAttempt, rememberAttempt } from "@/lib/checkout-attempt";
import { isEmail, normalisePhone } from "@/lib/checkout-fields";
import { TEST_SITE_TEXT } from "@/lib/test-site";
import { formatNaira } from "@/lib/money";
import { loadPaystack } from "@/lib/paystack-popup";
import { pickupDates, pickupDaysText, pickupWindow, type PickupLocation } from "@/lib/pickup";
import { productImage, productImageFit } from "@/lib/product-images";
import type { DeliveryArea } from "@/lib/store-data";
import { formatDate, isOpenNow, reopenText, scheduleDates, SCHEDULE_DAYS, type DayHours } from "@/lib/store-hours";
import { toInput, usePricedCart } from "@/lib/use-priced-cart";
import { whatsappOrderLink, WHATSAPP_NUMBER } from "@/lib/whatsapp";
import { whatsappLink } from "@/lib/contact";

const NOT_LISTED = "not-listed";
const DETAILS_KEY = "jarms-checkout-details";
// The form asks for first and last name; they are joined into one `name` for the server.
// placeLabel is only for showing the picked place again; the server ignores it.
type FormDetails = Omit<CheckoutDetails, "name"> & { firstName: string; lastName: string; placeLabel: string };
type FieldId = keyof FormDetails;
type FormError = { message: string; field?: FieldId };

/** 1 = Contact, 2 = Delivery, 3 = Payment. Steps after the open one are locked. */
type Step = 1 | 2 | 3;
const STEPS = ["Contact", "Delivery", "Payment"] as const;
const CONTACT_FIELDS: FieldId[] = ["firstName", "lastName", "email", "phone"];
const EMPTY: FormDetails = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  fulfilment: "delivery",
  pickupId: "",
  pickupDate: "",
  areaId: "",
  address: "",
  landmark: "",
  placeId: "",
  placeLabel: "",
  when: "asap",
  date: "",
};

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
 * One page, three steps: Contact, Delivery, Payment. Only one step is open.
 * "Continue" checks the open step, ticks it off and opens the next. Back and
 * Edit reopen an earlier step, which locks the ones after it again.
 *
 * Delivery or pickup (pickup paid online since 2026-12-16, at the places in
 * pickup_locations). Zone 8 and unlisted delivery areas go to WhatsApp with
 * the cart typed out.
 *
 * Payment opens as a Paystack popup OVER this page (no redirect), so the
 * customer never loses their order. If the popup can't load, we fall back to
 * Paystack's own page, which comes back to /checkout/callback.
 *
 * Money safety: this component never decides a price. It shows the server's
 * prices and sends only ids, counts, notes and the form to startCheckout,
 * which prices everything again from the database.
 */
export function CheckoutForm({
  hours,
  areas,
  places,
  addressSearch = false,
  testSite = false,
}: {
  hours: DayHours[];
  areas: DeliveryArea[];
  places: PickupLocation[];
  addressSearch?: boolean;
  testSite?: boolean;
}) {
  const { cart, mounted, priced, error, fresh, refresh } = usePricedCart();
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow();

  // Keep what they typed if they come back from Paystack (same tab only).
  // Read once when the component starts. The form only shows after `mounted`,
  // so the server's empty version is never compared with this one.
  const [details, setDetails] = useState<FormDetails>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DETAILS_KEY) ?? "null");
      return saved ? { ...EMPTY, ...saved } : EMPTY;
    } catch {
      return EMPTY; // server render (no sessionStorage) or blocked storage
    }
  });
  const [formError, setFormError] = useState<FormError | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [paying, setPaying] = useState<false | "starting" | "popup" | "confirming">(false);
  const [notice, setNotice] = useState<string | null>(null); // payment result from the popup
  const payingRef = useRef(false); // a ref updates instantly, so a double click can't slip through
  // Back from Paystack's own page (the fallback) with everything filled in: go straight to Payment.
  const [step, setStep] = useState<Step>(() =>
    params.get("payment") && !contactProblem(details) && (details.pickupId || (details.areaId && details.address)) ? 3 : 1,
  );
  const [summaryOpen, setSummaryOpen] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 769px)").matches,
  );
  const focusField = useRef<FieldId | null>(null); // a field to focus once its step is open
  const shownStep = useRef(step);
  const hideToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    try {
      sessionStorage.setItem(DETAILS_KEY, JSON.stringify(details));
    } catch {}
  }, [details]);

  // A step just opened: scroll up to it (so nobody is left at the bottom of
  // the page) and move keyboard and screen reader focus there too.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    scrollToStep(step);
    const field = focusField.current;
    focusField.current = null;
    document.getElementById(field ? `co-${field}` : `step-${step}-title`)?.focus({ preventScroll: true });
  }, [step]);

  // Start loading Paystack's popup script in the background, so Pay is quick.
  useEffect(() => {
    const t = setTimeout(() => loadPaystack().catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, []);

  const open = mounted && isOpenNow(hours, now);
  const dates = useMemo(() => scheduleDates(hours, now), [hours, now]);
  // Closed? "As soon as possible" isn't offered; default to the first open day.
  const when = open ? details.when : "scheduled";
  const date = dates.includes(details.date) ? details.date : (dates[0] ?? "");

  const isPickup = details.fulfilment === "pickup" && places.length > 0;
  const place = places.find((p) => p.id === details.pickupId);
  const placeDates = place ? pickupDates(place, now) : [];
  const pickupDate = placeDates.includes(details.pickupDate) ? details.pickupDate : (placeDates[0] ?? "");

  const area = areas.find((a) => a.id === details.areaId);
  const whatsappOnly = !isPickup && (details.areaId === NOT_LISTED || (area !== undefined && area.feeKobo === null));
  const feeKobo = isPickup ? (place ? 0 : null) : (area?.feeKobo ?? null);
  const totalKobo = priced && feeKobo !== null ? priced.subtotalKobo + feeKobo : null;

  const zones = useMemo(() => {
    const m = new Map<string, DeliveryArea[]>();
    for (const a of areas) m.set(a.zone, [...(m.get(a.zone) ?? []), a]);
    return [...m.entries()];
  }, [areas]);

  const set = <K extends FieldId>(k: K, v: FormDetails[K]) => {
    setDetails((d) => ({ ...d, [k]: v }));
    if (formError?.field === k) setFormError(null);
  };

  if (!mounted || (cart.length > 0 && !priced && !error)) return <div className={wrapCls}><p className="py-10 text-muted">Loading your cart...</p></div>;

  const paymentNotice = <PaymentNotice state={notice ?? params.get("payment")} onRetry={() => scrollToStep(step)} />;

  if (cart.length === 0) {
    return (
      <div className={`${wrapCls} pt-6`}>
        {paymentNotice}
        <div className="py-12 text-center">
          <p className="text-muted">Your cart is empty.</p>
          <Link href="/menu" className="mt-5 inline-flex h-12 items-center rounded-full bg-brand px-6 font-bold text-white hover:bg-brand-dark">
            Browse the menu
          </Link>
        </div>
      </div>
    );
  }
  if (error || !priced) {
    return (
      <div className={`${wrapCls} py-6`}>
        <p role="alert" className="rounded-xl bg-[#fff1f8] p-4 text-brand-dark">{error}</p>
      </div>
    );
  }

  const blocked = priced.hasProblems || !fresh;

  /** Open a step. Going back also hides old errors. */
  function goTo(next: Step, problem: FormError | null = null) {
    if (payingRef.current) return; // nothing may change while a payment is running
    setFormError(problem);
    focusField.current = problem?.field ?? null;
    if (next === step && problem?.field) document.getElementById(`co-${problem.field}`)?.focus();
    setStep(next);
  }

  function finishContact() {
    const problem = contactProblem(details);
    goTo(problem ? 1 : 2, problem);
  }

  function finishDelivery() {
    if (whatsappOnly) return;
    // Save the day exactly as shown, so Payment shows and sends what they agreed to.
    const chosen: FormDetails = isPickup
      ? { ...details, pickupDate }
      : { ...details, when, date: when === "scheduled" ? date : "" };
    const problem = deliveryProblem(chosen);
    if (!problem) setDetails(chosen);
    goTo(problem ? 2 : 3, problem);
  }

  /** Also run again on Pay: the shop may have closed since they ticked this step. */
  function deliveryProblem(d: FormDetails): FormError | null {
    if (isPickup) {
      if (!place) return { message: "Please choose where you'll pick up.", field: "pickupId" };
      if (!placeDates.includes(d.pickupDate)) return { message: "Please pick one of the pickup days shown.", field: "pickupDate" };
      return null;
    }
    if (d.address.trim().length < 5) return { message: "Please enter your delivery address.", field: "address" };
    if (!area) return { message: "Please choose your delivery area.", field: "areaId" };
    if (d.when === "asap" && !open) return { message: "We've just closed, so please pick a delivery day.", field: "date" };
    if (d.when === "scheduled" && !dates.includes(d.date)) return { message: "Please pick one of the delivery days shown.", field: "date" };
    return null;
  }

  async function pay() {
    if (payingRef.current) return;
    const contact = contactProblem(details);
    if (contact) return goTo(1, contact);
    const delivery = deliveryProblem(details);
    if (delivery) return goTo(2, delivery);
    if (priced!.hasProblems) {
      setToast("Some items in your cart are no longer available. Go back to your cart and remove them.");
      return;
    }
    if (!fresh || totalKobo === null) {
      setToast("Updating prices, one moment...");
      return;
    }
    payingRef.current = true;
    setPaying("starting");
    setFormError(null);
    setNotice(null);
    const { firstName, lastName, ...rest } = details;
    try {
      const res = await startCheckout({
        cart: toInput(cart),
        details: { ...rest, name: `${firstName.trim()} ${lastName.trim()}` },
        expectedTotalKobo: totalKobo,
        attemptId: crypto.randomUUID(),
        replacesToken: lastAttempt(),
      });
      if (res.ok) {
        rememberAttempt(res.trackingToken);
        openPopup(res);
        return;
      }
      if (res.kind === "busy") return;
      if (res.kind === "price_changed" || res.kind === "cart") refresh();
      if (res.kind === "cart") setToast(res.message);
      const field: FieldId | undefined = res.field === "name" ? "firstName" : res.field;
      payingRef.current = false;
      // The server refused one field: reopen the step it's in.
      goTo(field ? (CONTACT_FIELDS.includes(field) ? 1 : 2) : 3, { message: res.message, field });
    } catch {
      setFormError({ message: "We couldn't reach our server. Check your connection and try again." });
    }
    payingRef.current = false;
    setPaying(false);
  }

  /** Show Paystack over this page. Falls back to Paystack's own page if the popup can't load. */
  async function openPopup(res: { paymentUrl: string; accessCode: string; reference: string }) {
    const toPaystackPage = () => window.location.assign(res.paymentUrl); // comes back to /checkout/callback
    let Paystack;
    try {
      Paystack = await loadPaystack();
    } catch {
      toPaystackPage();
      return;
    }
    setPaying("popup");
    let settled = false; // Paystack calls one of these once; guard anyway
    new Paystack().resumeTransaction(res.accessCode, {
      onSuccess: () => {
        if (settled) return;
        settled = true;
        confirmPaid(res.reference);
      },
      onCancel: () => {
        if (settled) return;
        settled = true;
        setNotice("cancelled");
        payingRef.current = false;
        setPaying(false);
        document.getElementById("checkout-top")?.scrollIntoView({ behavior: "smooth" });
      },
      onError: () => {
        if (settled) return;
        settled = true;
        toPaystackPage();
      },
    });
  }

  /** The popup said "success". Only OUR server (asking Paystack) decides it's paid. */
  async function confirmPaid(reference: string) {
    setPaying("confirming");
    try {
      const r = await confirmCheckout(reference);
      if (r.state === "paid") return router.push(`/track/${r.trackingToken}?paid=1`);
      if (r.state === "checking") return router.push(`/track/${r.trackingToken}?checking=1`);
      setNotice(r.state === "problem" ? "problem" : "failed");
    } catch {
      setNotice("unconfirmed");
    }
    payingRef.current = false;
    setPaying(false);
    document.getElementById("checkout-top")?.scrollIntoView({ behavior: "smooth" });
  }

  const areaName = details.areaId === NOT_LISTED ? "an area that isn't listed" : area?.name;
  const whatsappDeliveryLink = whatsappOrderLink(`I'd like this delivered to ${areaName}:`, priced.lines, [
    details.address && `Address: ${details.address}`,
  ].filter(Boolean) as string[]);

  const payLabel =
    paying === "confirming" ? "Confirming your payment..." : paying ? "Opening Paystack..." : `Pay ${formatNaira(totalKobo ?? 0)}`;
  const count = priced.lines.reduce((n, l) => n + l.qty, 0);
  const locked = !!paying;
  const stateOf = (n: Step) => (n === step ? "open" : n < step ? "done" : "locked");
  const back = (to: Step) => (
    <button
      type="button"
      onClick={() => goTo(to)}
      disabled={locked}
      className={`${btnCls} flex-none border-2 border-line bg-white px-5 text-ink hover:bg-offwhite disabled:opacity-50 min-[481px]:px-7`}
    >
      <span aria-hidden>&larr;</span> Back
    </button>
  );
  const next = (label: string) => (
    <button type="submit" className={`${btnCls} min-w-0 flex-1 bg-brand px-3 text-white hover:bg-brand-dark`}>
      {label} <span aria-hidden>&rarr;</span>
    </button>
  );

  return (
    <>
      <Progress step={step} />
      <form
        onSubmit={(e) => {
          e.preventDefault(); // Enter does the same as the open step's button
          if (step === 1) finishContact();
          else if (step === 2) finishDelivery();
          else pay();
        }}
        noValidate
        className={`${wrapCls} grid items-start gap-4 pb-14 pt-4 min-[769px]:grid-cols-[minmax(0,1fr)_340px] min-[769px]:gap-6 min-[769px]:pt-8`}
      >
        {/* Order summary: above the steps on phones, sticky on the right on laptops. */}
        <aside
          className={`overflow-hidden rounded-[18px] border border-line bg-white min-[769px]:sticky min-[769px]:top-[164px] min-[769px]:col-start-2 min-[769px]:row-start-1 ${fresh ? "" : "opacity-60"}`}
          aria-busy={!fresh}
        >
          <h2>
            <button
              type="button"
              aria-expanded={summaryOpen}
              aria-controls="order-summary"
              onClick={() => setSummaryOpen((o) => !o)}
              className="flex w-full items-center gap-3 bg-plum px-4 py-3.5 text-left font-bold text-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white min-[769px]:px-5"
            >
              <span className="flex-1 text-[17px]">
                Your order <span className="text-sm font-normal text-pink-100">({count} item{count === 1 ? "" : "s"})</span>
              </span>
              {!summaryOpen && (
                <span className="whitespace-nowrap">
                  {formatNaira(totalKobo ?? priced.subtotalKobo)}
                  {totalKobo === null && !isPickup && <span className="text-sm font-normal text-pink-100"> + delivery</span>}
                </span>
              )}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`size-5 flex-none ${summaryOpen ? "rotate-180" : ""}`}>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </h2>

          <div id="order-summary" hidden={!summaryOpen} className="px-4 pb-4 pt-2 min-[769px]:px-5">
            <ul className="divide-y divide-line">
              {priced.lines.map((l) => {
                const img = productImage(l);
                return (
                  <li key={l.key} className={`flex gap-3 py-3 text-sm ${l.problem ? "opacity-60 grayscale" : ""}`}>
                    <span className="relative size-14 flex-none">
                      {img && (
                        <Image src={img} alt="" width={56} height={56} className={`size-14 rounded-xl bg-offwhite ${productImageFit(img)}`} />
                      )}
                      <span aria-hidden className="absolute -right-1.5 -top-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-plum px-1 text-xs font-bold text-white">
                        {l.qty}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block ${l.problem ? "line-through" : "font-semibold"}`}>
                        <span className="sr-only">{l.qty} times </span>
                        {l.name}
                      </span>
                      <span className="block text-muted">{l.label}</span>
                      {l.toppings.length > 0 && <span className="block text-muted">+ {l.toppings.map((t) => `${t.count} ${t.name}`).join(", ")}</span>}
                      {l.note && <span className="block break-words italic text-muted">Note: {l.note}</span>}
                      {l.problem && <span className="block font-semibold text-brand-dark">{l.problem}</span>}
                    </span>
                    <span className="whitespace-nowrap font-semibold">{formatNaira(l.lineTotalKobo)}</span>
                  </li>
                );
              })}
            </ul>
            <dl className="space-y-1.5 border-t border-line pt-3 text-[15px]">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd>{formatNaira(priced.subtotalKobo)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">{isPickup ? "Pickup" : "Delivery"}</dt>
                <dd>
                  {isPickup
                    ? "Free"
                    : feeKobo !== null
                      ? formatNaira(feeKobo)
                      : whatsappOnly
                        ? "On WhatsApp"
                        : "Depends on your area"}
                </dd>
              </div>
              {totalKobo !== null && !whatsappOnly && (
                <div className="flex items-baseline justify-between border-t border-line pt-3 font-bold">
                  <dt className="text-[17px]">Total</dt>
                  <dd className="text-[22px]">{formatNaira(totalKobo)}</dd>
                </div>
              )}
            </dl>
          </div>
          {priced.hasProblems && (
            <p className="border-t border-line p-4 text-sm font-semibold text-brand-dark min-[769px]:px-5">
              Some items are no longer available.{" "}
              <Link href="/cart" className="underline">
                Fix your cart
              </Link>{" "}
              to pay.
            </p>
          )}
        </aside>

        <div id="checkout-top" className="min-w-0 scroll-mt-40 space-y-4 min-[769px]:col-start-1 min-[769px]:row-start-1">
          {paymentNotice}

          {!open && (
            <div className="rounded-[14px] bg-[#fde6f2] p-4 text-plum">
              <p className="font-bold">We&apos;re closed right now.</p>
              <p className="mt-1 text-sm">
                {reopenText(hours, now)} You can still order now and choose a delivery or pickup day.
              </p>
            </div>
          )}

          <StepCard
            n={1}
            title="Contact information"
            state={stateOf(1)}
            onEdit={locked ? undefined : () => goTo(1)}
            recap={
              <>
                <p className="font-semibold text-ink">{details.firstName} {details.lastName}</p>
                <p className="break-words">{details.email}</p>
                <p>{showPhone(details.phone)}</p>
              </>
            }
          >
            <div className="grid gap-x-4 min-[481px]:grid-cols-2">
              <Field id="firstName" label="First name" error={formError}>
                <input id="co-firstName" autoComplete="given-name" maxLength={40} value={details.firstName} onChange={(e) => set("firstName", e.target.value)} className={inputCls} />
              </Field>
              <Field id="lastName" label="Last name" error={formError}>
                <input id="co-lastName" autoComplete="family-name" maxLength={39} value={details.lastName} onChange={(e) => set("lastName", e.target.value)} className={inputCls} />
              </Field>
            </div>
            <Field id="email" label="Email address" below="Your receipt and order confirmation go here." error={formError}>
              <input id="co-email" type="email" inputMode="email" autoComplete="email" value={details.email} onChange={(e) => set("email", e.target.value)} className={inputCls} />
            </Field>
            <Field id="phone" label="Phone number" below="We may call or WhatsApp you about your order." error={formError}>
              <div className="flex rounded-xl border border-line bg-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
                <span className="flex flex-none items-center rounded-l-[11px] border-r border-line bg-offwhite px-3 font-semibold text-muted">+234</span>
                <input id="co-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" value={details.phone} onChange={(e) => set("phone", e.target.value)} className="h-[46px] w-full min-w-0 rounded-r-[11px] bg-white px-3 text-base outline-none" />
              </div>
            </Field>
            <div className="mt-6 flex">{next("Continue to delivery")}</div>
          </StepCard>

          <StepCard
            n={2}
            title={places.length > 0 ? "Delivery or pickup" : "Delivery"}
            state={stateOf(2)}
            onEdit={locked ? undefined : () => goTo(2)}
            recap={
              isPickup && place ? (
                <>
                  <p className="font-semibold text-ink">Pickup at {place.name}</p>
                  <p>{place.address}</p>
                  {details.pickupDate && <p>{formatDate(details.pickupDate)}, {pickupWindow(place)}</p>}
                </>
              ) : (
                <>
                  <p className="break-words font-semibold text-ink">{details.address}</p>
                  <p className="break-words">{[area?.name, details.landmark.trim() && `near ${details.landmark.trim()}`].filter(Boolean).join(", ")}</p>
                  <p>{details.when === "asap" ? "As soon as possible" : details.date && formatDate(details.date)}</p>
                </>
              )
            }
          >
            {places.length > 0 && (
              <fieldset className="mb-5">
                <legend className="mb-2 font-semibold">How would you like to get it?</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["delivery", "pickup"] as const).map((f) => (
                    <label key={f} className={`flex cursor-pointer flex-col rounded-[14px] border-2 p-3 ${details.fulfilment === f ? "border-brand bg-[#fff1f8]" : "border-line"}`}>
                      <span className="flex items-center gap-2 font-semibold">
                        <input type="radio" name="fulfilment" checked={details.fulfilment === f} onChange={() => set("fulfilment", f)} className="size-5 accent-brand" />
                        {f === "delivery" ? "Delivery" : "Pickup"}
                      </span>
                      <span className="mt-0.5 pl-7 text-sm text-muted">
                        {f === "delivery" ? (area?.feeKobo ? formatNaira(area.feeKobo) : "To your door") : `Free, ${places.length} place${places.length === 1 ? "" : "s"}`}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {isPickup ? (
              <>
            <fieldset className="mb-5 mt-6">
              <legend className="mb-2 font-semibold">Where will you pick up?</legend>
              <div className="space-y-2">
                {places.map((p) => (
                  <label
                    key={p.id}
                    className={`flex cursor-pointer gap-3 rounded-[14px] border-2 p-3 ${
                      details.pickupId === p.id ? "border-brand bg-[#fff1f8]" : "border-line"
                    }`}
                  >
                    <input
                      id={p === places[0] ? "co-pickupId" : undefined}
                      type="radio"
                      name="pickupId"
                      checked={details.pickupId === p.id}
                      onChange={() => set("pickupId", p.id)}
                      className="mt-0.5 size-5 flex-none accent-brand"
                    />
                    <span>
                      <span className="block font-semibold">{p.name}</span>
                      <span className="block text-sm">{p.address}</span>
                      <span className="block text-sm text-muted">
                        {pickupDaysText(p.openDays)}, {pickupWindow(p)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {formError?.field === "pickupId" && (
                <p role="alert" className="mt-1 text-sm font-semibold text-brand-dark">{formError.message}</p>
              )}
            </fieldset>

            {place && (
              <div className="mb-5">
                <label htmlFor="co-pickupDate" className="mb-1.5 block font-semibold">
                  Pickup day
                </label>
                {placeDates.length > 0 ? (
                  <>
                    <select
                      id="co-pickupDate"
                      value={pickupDate}
                      onChange={(e) => set("pickupDate", e.target.value)}
                      className={inputCls}
                    >
                      {placeDates.map((d) => (
                        <option key={d} value={d}>
                          {formatDate(d)}, {pickupWindow(place)}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-sm text-muted">
                      Come any time from {pickupWindow(place)} (Lagos time) on that day.
                    </p>
                  </>
                ) : (
                  <p className="text-sm">No pickup days are open here in the next {SCHEDULE_DAYS} days.</p>
                )}
                {formError?.field === "pickupDate" && (
                  <p role="alert" className="mt-1 text-sm font-semibold text-brand-dark">{formError.message}</p>
                )}
                <p className="mt-3 rounded-[14px] bg-offwhite p-3 text-sm">
                  Can&apos;t make it at that time, or need to change something?{" "}
                  <a href={whatsappLink("Hello Jarms Delight, I need to change my pickup.")} className="font-semibold text-[#1f7a4d] underline">
                    Message us on WhatsApp
                  </a>
                  .
                </p>
              </div>
            )}
              </>
            ) : (
              <>
            {addressSearch && (
              <AddressSearch
                picked={details.placeId ? { placeId: details.placeId, formattedAddress: details.placeLabel } : null}
                onPick={(p) =>
                  setDetails((d) => ({
                    ...d,
                    placeId: p.placeId,
                    placeLabel: p.formattedAddress,
                    // Fill the address line if it's empty; they can add a house number.
                    address: d.address.trim() ? d.address : p.formattedAddress,
                  }))
                }
                onClear={() => setDetails((d) => ({ ...d, placeId: "", placeLabel: "" }))}
              />
            )}
            <Field
              id="address"
              label="Delivery address"
              hint={addressSearch ? "House number, street and area. Type it if the search can't find it." : undefined}
              error={formError}
            >
              <textarea id="co-address" autoComplete="street-address" rows={2} value={details.address} onChange={(e) => set("address", e.target.value)} className={`${inputCls} h-auto py-3`} />
            </Field>
        <div className="grid grid-cols-2 gap-x-3 min-[481px]:gap-x-4">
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
          {/* We only deliver in Lagos, so the state is shown but never sent to the server. */}
          <div className="mb-4">
            <label htmlFor="co-state" className="mb-1.5 block font-semibold">
              State
            </label>
            <select id="co-state" defaultValue="Lagos" className={`${inputCls} bg-[#f1ece9]! text-muted`}>
              <option value="Lagos">Lagos</option>
            </select>
          </div>
        </div>

        {whatsappOnly ? (
          <p className="mb-5 rounded-[14px] bg-gold p-4 text-sm text-gold-ink">
            {details.areaId === NOT_LISTED
              ? "No problem. Send us your order on WhatsApp and we'll tell you the delivery price."
              : `Delivery to ${area?.name} is priced on WhatsApp. Send us your order and we'll confirm the price.`}
          </p>
        ) : (
          <>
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
              </>
            )}

            <div className="mt-6 flex gap-2 min-[481px]:gap-3">
              {back(1)}
              {whatsappOnly ? (
                <a href={whatsappDeliveryLink} className={`${btnCls} min-w-0 flex-1 bg-[#1f8f4e] px-3 text-white hover:bg-[#187540]`}>
                  Order on WhatsApp
                </a>
              ) : (
                next("Continue to payment")
              )}
            </div>
          </StepCard>

          <StepCard n={3} title="Payment" state={stateOf(3)}>
            <PaystackTrust />
            {testSite && <p className={testNoteCls}>{TEST_SITE_TEXT}</p>}
            {formError && !formError.field && (
              <p role="alert" className="mt-4 text-sm font-semibold text-brand-dark">{formError.message}</p>
            )}
            <div className="mt-6 flex gap-2 min-[481px]:gap-3">
              {back(2)}
              <button
                type="submit"
                disabled={locked}
                aria-disabled={blocked}
                className={`${btnCls} min-w-0 flex-1 px-3 text-white disabled:cursor-wait ${blocked ? "cursor-not-allowed bg-[#bdb3b7]" : "bg-brand hover:bg-brand-dark"}`}
              >
                {payLabel}
              </button>
            </div>
            <p className="mt-3 text-center text-[13px] text-muted">Your card details go straight to Paystack. We never see or store them.</p>
          </StepCard>
        </div>

        <Toast message={toast} onDone={hideToast} />
      </form>
    </>
  );
}

/** Is the Contact step filled in properly? Same checks as the server. */
function contactProblem(d: FormDetails): FormError | null {
  if (!d.firstName.trim()) return { message: "Please enter your first name.", field: "firstName" };
  if (!d.lastName.trim()) return { message: "Please enter your last name.", field: "lastName" };
  if (!isEmail(d.email)) return { message: "Please enter a valid email. Your receipt goes there.", field: "email" };
  if (!normalisePhone(d.phone)) return { message: "Please enter a Nigerian phone number, like 0803 123 4567.", field: "phone" };
  return null;
}

/** "08031234567" -> "+234 803 123 4567" */
function showPhone(raw: string) {
  return (normalisePhone(raw) ?? raw).replace(/^(\+234)(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3 $4");
}

function scrollToStep(step: Step) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(`step-${step}`)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
}

const wrapCls = "mx-auto w-full max-w-[1100px] px-3 min-[481px]:px-4";
const btnCls =
  "inline-flex h-[54px] items-center justify-center gap-2 rounded-full text-base font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand min-[481px]:text-[17px]";

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/** Contact, Delivery, Payment. Stays under the site header while scrolling. */
function Progress({ step }: { step: Step }) {
  return (
    <div className="sticky top-16 z-10 border-b border-line bg-white min-[769px]:top-20">
      <ol aria-label="Checkout steps" className={`${wrapCls} flex items-center py-3 min-[769px]:py-4`}>
        {STEPS.map((label, i) => {
          const done = i + 1 < step;
          const now = i + 1 === step;
          return (
            <li key={label} aria-current={now ? "step" : undefined} className="flex items-center">
              {i > 0 && <span aria-hidden className={`mx-1.5 h-0.5 w-2 rounded-full min-[361px]:mx-2 min-[361px]:w-3 min-[400px]:w-6 min-[769px]:mx-4 min-[769px]:w-16 ${done || now ? "bg-plum" : "bg-line"}`} />}
              <span
                aria-hidden
                className={`mr-1.5 flex size-6 flex-none items-center justify-center rounded-full text-sm font-bold min-[361px]:size-7 min-[769px]:mr-2.5 min-[769px]:size-8 ${
                  done ? "bg-plum text-white" : now ? "bg-brand text-white" : "border-2 border-line text-muted"
                }`}
              >
                {done ? <CheckIcon /> : i + 1}
              </span>
              <span className={`text-[13px] min-[361px]:text-sm min-[769px]:text-base ${now ? "font-bold" : done ? "font-semibold text-plum" : "text-muted"}`}>
                {label}
                {done && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StepCard({
  n,
  title,
  state,
  recap,
  onEdit,
  children,
}: {
  n: Step;
  title: string;
  state: "open" | "done" | "locked";
  recap?: React.ReactNode;
  onEdit?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section
      id={`step-${n}`}
      aria-labelledby={`step-${n}-title`}
      className={`scroll-mt-[136px] rounded-[18px] border-2 bg-white min-[769px]:scroll-mt-[164px] ${state === "open" ? "border-brand" : "border-line"}`}
    >
      <div className={`flex items-center gap-3 px-4 py-4 min-[769px]:px-6 ${state === "open" ? "border-b border-line" : ""}`}>
        <span
          aria-hidden
          className={`flex size-8 flex-none items-center justify-center rounded-full font-bold ${
            state === "open" ? "bg-brand text-white" : state === "done" ? "bg-plum text-white" : "bg-[#f1e7e3] text-muted"
          }`}
        >
          {state === "done" ? <CheckIcon /> : n}
        </span>
        <h2 id={`step-${n}-title`} tabIndex={-1} className={`flex-1 text-lg font-bold outline-none ${state === "locked" ? "text-muted" : ""}`}>
          {title}
        </h2>
        {state === "done" && onEdit && (
          <button type="button" onClick={onEdit} className="-m-2 p-2 font-semibold text-brand-dark underline underline-offset-4">
            Edit<span className="sr-only"> {title}</span>
          </button>
        )}
      </div>
      {state === "open" && <div className="px-4 pb-5 pt-5 min-[769px]:px-6 min-[769px]:pb-6">{children}</div>}
      {state === "done" && <div className="space-y-0.5 px-4 pb-4 pl-[60px] text-[15px] text-muted min-[769px]:pl-[68px]">{recap}</div>}
    </section>
  );
}

const testNoteCls = "mt-3 rounded-[12px] bg-ink px-3 py-2 text-center text-sm font-semibold text-white";

const inputCls =
  "h-12 w-full rounded-xl border border-line bg-white px-3 text-base focus:outline-2 focus:outline-offset-2 focus:outline-brand";

function Field({
  id,
  label,
  hint,
  below,
  error,
  children,
}: {
  id: FieldId;
  label: string;
  hint?: string;
  below?: string;
  error: FormError | null;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <label htmlFor={`co-${id}`} className="mb-1.5 block font-semibold">
        {label} {hint && <small className="font-normal text-muted">{hint}</small>}
      </label>
      {children}
      {below && error?.field !== id && <p className="mt-1.5 text-sm text-muted">{below}</p>}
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
function PaymentNotice({ state, onRetry }: { state: string | null; onRetry: () => void }) {
  if (!state) return null;
  if (state === "unconfirmed") {
    return (
      <div role="alert" className="rounded-[14px] bg-gold p-4 text-gold-ink">
        <p className="font-bold">We couldn&apos;t confirm your payment yet</p>
        <p className="mt-1 text-sm">
          Please don&apos;t pay again. Check your connection, then chat with us on WhatsApp and we&apos;ll confirm it for you.
        </p>
      </div>
    );
  }
  const text =
    state === "cancelled"
      ? "You closed the payment window, so nothing was charged."
      : state === "problem"
        ? "Something didn't match with this payment, so we didn't confirm it. Please chat with us on WhatsApp before paying again."
        : "Your payment didn't go through, so nothing was charged.";
  return (
    <div role="alert" className="rounded-[14px] bg-[#fff1f8] p-4 text-brand-dark">
      <p className="font-bold">Payment not completed</p>
      <p className="mt-1 text-sm">{text} Your cart is still saved.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {state !== "problem" && (
          <button type="button" onClick={onRetry} className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-white">
            Try again
          </button>
        )}
        <a href={`https://wa.me/${WHATSAPP_NUMBER}`} className="rounded-full bg-[#1f8f4e] px-4 py-2 text-sm font-bold text-white">
          Chat on WhatsApp
        </a>
      </div>
    </div>
  );
}
