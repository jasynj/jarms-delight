"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { initializeTransaction } from "@/lib/paystack";
import { InvalidCartError, parseCartInput, priceCart } from "@/lib/pricing";
import { fetchDeliveryAreas, fetchStoreHours } from "@/lib/store-data";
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
 * 4. Check the delivery area (fee from the database) and the delivery time
 *    against opening hours.
 * 5. Save the order as "pending_payment" in one transaction (create_order),
 *    which also cancels this browser's previous unpaid attempt.
 * 6. Ask Paystack for a payment page and send the customer there.
 *
 * Server Functions can be called with a hand-made POST request, so every
 * input is treated as untrusted.
 */

export type CheckoutDetails = {
  name: string;
  phone: string;
  email: string;
  areaId: string;
  address: string;
  landmark: string;
  when: "asap" | "scheduled";
  date: string; // "2026-12-14" when scheduled, else ""
};

export type StartCheckoutResult =
  | { ok: true; paymentUrl: string; trackingToken: string }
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
  const areaId = clip(d.areaId, 40);
  const when = d.when === "asap" ? "asap" : "scheduled";
  const date = clip(d.date, 10);
  const phone = normalisePhone(clip(d.phone, 30));

  if (name.length < 2) return fail("form", "Please enter your name.", "name");
  if (!phone) return fail("form", "Please enter a Nigerian phone number, like 0803 123 4567.", "phone");
  if (!EMAIL.test(email)) return fail("form", "Please enter a valid email. Your receipt goes there.", "email");
  if (!UUID.test(areaId)) return fail("form", "Please choose your delivery area.", "areaId");
  if (address.length < 5) return fail("form", "Please enter your delivery address.", "address");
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

    const [priced, areas, hours] = await Promise.all([priceCart(lines), fetchDeliveryAreas(), fetchStoreHours()]);
    if (priced.hasProblems) {
      return fail("cart", "Some items in your cart are no longer available. Please remove them, then pay.");
    }

    // 4a. Area and fee (fresh) ---------------------------------------------
    const area = areas.find((a) => a.id === areaId);
    if (!area) return fail("area", "We don't deliver to that area online. Please chat with us on WhatsApp.", "areaId");
    if (area.feeKobo === null) {
      return fail("area", `Delivery to ${area.name} is priced on WhatsApp. Please chat with us there.`, "areaId");
    }

    // 3. Price changed while they were looking? -----------------------------
    const totalKobo = priced.subtotalKobo + area.feeKobo;
    if (input.expectedTotalKobo !== totalKobo) {
      return fail("price_changed", "A price changed while you were checking out. Please check the new total, then pay.");
    }

    // 4b. Delivery time ------------------------------------------------------
    const now = new Date();
    let scheduledDate: string | null = null;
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

    // 5. Save the order (one transaction) -----------------------------------
    const reference = `JD-${input.attemptId}`;
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .rpc("create_order", {
        p_order: {
          customer_name: name,
          customer_phone: phone,
          customer_email: email,
          area_id: area.id,
          area_name: area.name,
          delivery_address: address,
          delivery_landmark: landmark,
          scheduled_date: scheduledDate,
          subtotal_kobo: priced.subtotalKobo,
          delivery_fee_kobo: area.feeKobo,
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

    // 6. Paystack payment page -----------------------------------------------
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
      return { ok: true, paymentUrl: tx.authorization_url, trackingToken: data.tracking_token };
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
