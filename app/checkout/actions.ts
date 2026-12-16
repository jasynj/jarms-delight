"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { confirmPayment } from "@/lib/confirm-payment";
import { initializeTransaction } from "@/lib/paystack";
import { pickupDates } from "@/lib/pickup";
import { PLACE_ID } from "@/lib/places";
import { InvalidCartError, parseCartInput, priceCart } from "@/lib/pricing";
import { fetchDeliveryAreas, fetchPickupLocations, fetchStoreHours } from "@/lib/store-data";
import { isOpenNow, scheduleDates } from "@/lib/store-hours";

/**
 * "Pay" button. Runs ONLY on the server. Order of work matters:
 *
 * 1. Check the form.
 * 2. Price the cart from a FRESH database read (never the cached menu, never
 *    amounts from the browser). Anything sold out, hidden or not allowed blocks
 *    checkout; the customer fixes their cart themselves.
 * 3. If the total differs from what the customer was shown (a price changed
 *    while they were on the page), stop and show them the new total first.
 * 4. Delivery: check the area (fee from the database) and the delivery time
 *    against opening hours. Pickup: check the place and the pickup day
 *    against that place's own days, hours and order deadline. No fee.
 * 5. Save the order as "pending_payment" in one transaction (create_order),
 *    which also cancels this browser's previous unpaid attempt.
 * 6. Ask Paystack to start the payment. The browser opens it as a popup over
 *    the checkout page (access_code); the authorization_url is the fallback
 *    if the popup can't load. Either way, only confirmCheckout / the callback
 *    / the webhook (all via Paystack's verify API) can mark the order paid.
 *
 * Server Functions can be called with a hand-made POST request, so every
 * input is treated as untrusted.
 */

export type CheckoutDetails = {
  name: string;
  phone: string;
  email: string;
  fulfilment: "delivery" | "pickup";
  pickupId: string;
  pickupDate: string; // "2026-12-20" for pickup, else ""
  areaId: string;
  address: string;
  landmark: string;
  placeId: string; // Google place picked in the address search, or "" (typed by hand)
  when: "asap" | "scheduled";
  date: string; // "2026-12-14" when scheduled, else ""
};

export type StartCheckoutResult =
  | { ok: true; paymentUrl: string; accessCode: string; reference: string; trackingToken: string }
  | {
      ok: false;
      kind: "form" | "cart" | "price_changed" | "area" | "time" | "busy" | "error";
      message: string;
      field?: keyof CheckoutDetails;
    };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Nigerian mobile: 0803..., 803..., +234803..., spaces/dashes allowed -> "+234803..." */
function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, "");
  const m = digits.match(/^(?:\+?234|0)?([789][01]\d{8})$/);
  return m ? `+234${m[1]}` : null;
}

function fail(kind: Exclude<StartCheckoutResult, { ok: true }>["kind"], message: string, field?: keyof CheckoutDetails) {
  return { ok: false as const, kind, message, field };
}

const clip = (s: unknown, max: number) => (typeof s === "string" ? s.trim().slice(0, max) : "");

export async function startCheckout(input: {
  cart: unknown;
  details: unknown;
  expectedTotalKobo: unknown; // what the customer saw; only used to detect price changes
  attemptId: unknown; // random id made by the browser per Pay press: stops double-clicks making 2 orders
  replacesToken: unknown; // this browser's previous unpaid attempt, to cancel it
}): Promise<StartCheckoutResult> {
  // 1. The form -------------------------------------------------------------
  const d = (input.details ?? {}) as Record<string, unknown>;
  const name = clip(d.name, 80);
  const email = clip(d.email, 120).toLowerCase();
  const address = clip(d.address, 300);
  const landmark = clip(d.landmark, 150);
  const placeId = typeof d.placeId === "string" && PLACE_ID.test(d.placeId) ? d.placeId : null;
  const areaId = clip(d.areaId, 40);
  const pickup = d.fulfilment === "pickup";
  const pickupId = clip(d.pickupId, 40);
  const pickupDate = clip(d.pickupDate, 10);
  const when = d.when === "asap" ? "asap" : "scheduled";
  const date = clip(d.date, 10);
  const phone = normalisePhone(clip(d.phone, 30));

  if (name.length < 2) return fail("form", "Please enter your name.", "name");
  if (!phone) return fail("form", "Please enter a Nigerian phone number, like 0803 123 4567.", "phone");
  if (!EMAIL.test(email)) return fail("form", "Please enter a valid email. Your receipt goes there.", "email");
  if (pickup) {
    if (!UUID.test(pickupId)) return fail("form", "Please choose where you'll pick up.", "pickupId");
  } else {
    if (!UUID.test(areaId)) return fail("form", "Please choose your delivery area.", "areaId");
    if (address.length < 5) return fail("form", "Please enter your delivery address.", "address");
  }
  if (typeof input.attemptId !== "string" || !UUID.test(input.attemptId)) return fail("error", "Please refresh the page and try again.");
  const replacesToken =
    typeof input.replacesToken === "string" && UUID.test(input.replacesToken) ? input.replacesToken : null;

  try {
    // 2. Fresh prices -------------------------------------------------------
    let lines;
    try {
      lines = parseCartInput(input.cart);
    } catch (e) {
      if (e instanceof InvalidCartError) return fail("cart", "Something in your cart looks wrong. Please empty it and add items again.");
      throw e;
    }
    if (lines.length === 0) return fail("cart", "Your cart is empty.");

    const [priced, areas, hours, places] = await Promise.all([
      priceCart(lines),
      pickup ? Promise.resolve([]) : fetchDeliveryAreas(),
      fetchStoreHours(),
      pickup ? fetchPickupLocations() : Promise.resolve([]),
    ]);
    if (priced.hasProblems) {
      return fail("cart", "Some items in your cart are no longer available. Please remove them, then pay.");
    }

    const now = new Date();
    let scheduledDate: string | null = null;
    let feeKobo = 0;
    let where: Record<string, string | null>;

    if (pickup) {
      // 4. Pickup place and day (fresh) ---------------------------------------
      const place = places.find((p) => p.id === pickupId);
      if (!place) return fail("area", "That pickup place isn't available. Please choose another.", "pickupId");
      if (!pickupDates(place, now).includes(pickupDate)) {
        return fail("time", "Please pick one of the pickup days shown.", "pickupDate");
      }
      scheduledDate = pickupDate;
      where = { pickup_location_id: place.id, pickup_location_name: place.name, pickup_address: place.address };
    } else {
      // 4a. Area and fee (fresh) ---------------------------------------------
      const area = areas.find((a) => a.id === areaId);
      if (!area) return fail("area", "We don't deliver to that area online. Please chat with us on WhatsApp.", "areaId");
      if (area.feeKobo === null) {
        return fail("area", `Delivery to ${area.name} is priced on WhatsApp. Please chat with us there.`, "areaId");
      }
      feeKobo = area.feeKobo;

      // 4b. Delivery time ----------------------------------------------------
      if (when === "asap") {
        if (!isOpenNow(hours, now)) {
          return fail("time", "We're closed right now, so please pick a delivery date.", "when");
        }
      } else {
        if (!scheduleDates(hours, now).includes(date)) {
          return fail("time", "Please pick one of the delivery dates shown.", "date");
        }
        scheduledDate = date;
      }
      // Only the place id goes to the database: create_order copies the
      // coordinates from what OUR server fetched from Google (place_details_cache).
      where = {
        area_id: area.id,
        area_name: area.name,
        delivery_address: address,
        delivery_landmark: landmark,
        delivery_place_id: placeId,
      };
    }

    // 3. Price changed while they were looking? -----------------------------
    const totalKobo = priced.subtotalKobo + feeKobo;
    if (input.expectedTotalKobo !== totalKobo) {
      return fail("price_changed", "A price changed while you were checking out. Please check the new total, then pay.");
    }

    // 5. Save the order (one transaction) -----------------------------------
    const reference = `JD-${input.attemptId}`;
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .rpc("create_order", {
        p_order: {
          customer_name: name,
          customer_phone: phone,
          customer_email: email,
          fulfillment_type: pickup ? "pickup" : "delivery",
          ...where,
          scheduled_date: scheduledDate,
          subtotal_kobo: priced.subtotalKobo,
          delivery_fee_kobo: feeKobo,
          total_kobo: totalKobo,
          paystack_reference: reference,
        },
        p_items: priced.lines.map((l) => ({
          variant_id: l.variantId,
          product_name: l.name,
          variant_label: l.label,
          variant_price_kobo: l.basePriceKobo,
          unit_price_kobo: l.itemPriceKobo,
          quantity: l.qty,
          note: l.note,
          toppings: l.toppings.map((t) => ({
            topping_id: t.id,
            topping_name: t.name,
            unit_price_kobo: t.unitPriceKobo,
            quantity: t.count,
          })),
        })),
        p_replaces_token: replacesToken,
      })
      .single<{ order_id: string; order_number: number; tracking_token: string; total_kobo: number }>();

    if (error) {
      // 23505 = unique violation on paystack_reference: this exact Pay press
      // was already received (double click). The first request carries on.
      if (error.code === "23505") return fail("busy", "Already taking you to payment...");
      throw new Error(`create_order failed: ${error.message}`);
    }

    // 6. Start the Paystack payment ---------------------------------------------
    const origin = await siteOrigin();
    try {
      const tx = await initializeTransaction({
        email,
        amountKobo: data.total_kobo, // the number the DATABASE saved, not anything from the browser
        reference,
        callbackUrl: `${origin}/checkout/callback`,
        cancelUrl: `${origin}/checkout?payment=cancelled`,
        orderNumber: data.order_number,
      });
      return {
        ok: true,
        paymentUrl: tx.authorization_url,
        accessCode: tx.access_code,
        reference,
        trackingToken: data.tracking_token,
      };
    } catch (e) {
      console.error(e);
      // No payment page, so this attempt can never be paid: close it now.
      await supabase.from("orders").update({ status: "cancelled" }).eq("id", data.order_id).eq("status", "pending_payment");
      await supabase.from("order_status_history").insert({
        order_id: data.order_id,
        from_status: "pending_payment",
        to_status: "cancelled",
        note: "Could not start the Paystack payment",
      });
      return fail("error", "We couldn't reach Paystack. Please try again in a minute, or order on WhatsApp.");
    }
  } catch (e) {
    console.error(e);
    return fail("error", "Something went wrong on our side. Please try again, or order on WhatsApp.");
  }
}

/**
 * Called by the checkout page when the Paystack popup says "success".
 * The popup's word proves nothing (anyone can call this), so this asks
 * Paystack's verify API through confirmPayment, the same path as the
 * callback and the webhook. Only a verified, correct amount marks it paid.
 */
export type ConfirmCheckoutResult =
  | { state: "paid"; trackingToken: string }
  | { state: "checking"; trackingToken: string }
  | { state: "not_paid" | "problem" };

export async function confirmCheckout(reference: unknown): Promise<ConfirmCheckoutResult> {
  if (typeof reference !== "string" || !/^JD-[0-9a-f-]{36}$/i.test(reference)) return { state: "not_paid" };
  const r = await confirmPayment(reference, "callback");
  if (r.state === "paid" || r.state === "already_paid") return { state: "paid", trackingToken: r.trackingToken };
  // Couldn't reach Paystack: the tracking page checks again, and so does the webhook.
  if (r.state === "error" && r.trackingToken) return { state: "checking", trackingToken: r.trackingToken };
  if (r.state === "amount_mismatch") return { state: "problem" };
  return { state: "not_paid" };
}

/**
 * Where Paystack should send the customer back to.
 * On Vercel this MUST come from environment variables, never from the
 * request: a faked Host header could otherwise point the redirect elsewhere.
 * - SITE_URL (set by us in Vercel) always wins.
 * - Preview links: Vercel itself sets VERCEL_BRANCH_URL / VERCEL_URL (no
 *   "https://"), so a preview works without setting SITE_URL. Never used for
 *   the live site, which must have SITE_URL.
 */
async function siteOrigin(): Promise<string> {
  const fromEnv = process.env.SITE_URL?.replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const vercelHost = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  if (process.env.VERCEL_ENV === "preview" && vercelHost) return `https://${vercelHost}`;
  if (process.env.NODE_ENV === "production") throw new Error("Set SITE_URL in the environment.");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:3000"}`;
}
