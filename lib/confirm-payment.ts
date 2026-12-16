import "server-only";
import { after } from "next/server";
import { sendOrderConfirmation } from "@/lib/order-email";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTransaction } from "@/lib/paystack";

export type ConfirmResult =
  | { state: "paid" | "already_paid"; trackingToken: string }
  | { state: "not_paid" | "amount_mismatch" | "not_found" | "error"; trackingToken: string | null };

/**
 * The ONLY way an order becomes "paid". Used by both the browser coming back
 * from Paystack (callback) and Paystack's own server-to-server webhook.
 *
 * We never trust "?status=success" in a URL or the webhook body on its own.
 * We ask Paystack's verify API, then the database function checks that the
 * amount equals the order total and currency is NGN. Running it twice is
 * harmless: the second call returns "already_paid".
 */
export async function confirmPayment(reference: string, source: "callback" | "webhook"): Promise<ConfirmResult> {
  const supabase = createAdminClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, tracking_token")
    .eq("paystack_reference", reference)
    .maybeSingle();
  if (!order) return { state: "not_found", trackingToken: null };

  let tx;
  try {
    tx = await verifyTransaction(reference);
  } catch (e) {
    console.error(e);
    return { state: "error", trackingToken: order.tracking_token };
  }
  if (tx.status !== "success") return { state: "not_paid", trackingToken: order.tracking_token };

  const { data, error } = await supabase
    .rpc("mark_order_paid", {
      p_reference: reference,
      p_amount_kobo: tx.amount,
      p_currency: tx.currency,
      p_paid_at: tx.paid_at,
      p_source: source,
    })
    .single<{ result: string; tracking_token: string | null }>();
  if (error) {
    console.error(error);
    return { state: "error", trackingToken: order.tracking_token };
  }

  if (data.result === "refunded") {
    // Paystack says "success" for an order we already refunded. The database
    // left it refunded and flagged it for staff. To the customer and to
    // Paystack this is "handled": no error, no email, show their order page.
    console.warn(`Payment success reported for refunded order (${reference})`);
    return { state: "already_paid", trackingToken: order.tracking_token };
  }
  if (data.result === "paid" || data.result === "already_paid") {
    // Confirmation email, after the response so the customer never waits on
    // it. Sent at most once per order, whichever path gets here first.
    after(() => sendOrderConfirmation(order.id));
    return { state: data.result, trackingToken: order.tracking_token };
  }
  if (data.result === "amount_mismatch") {
    console.error(`Paystack amount mismatch for ${reference}`);
    return { state: "amount_mismatch", trackingToken: order.tracking_token };
  }
  return { state: "not_found", trackingToken: null };
}
