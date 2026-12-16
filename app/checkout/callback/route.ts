import { type NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { confirmPayment } from "@/lib/confirm-payment";

/**
 * Paystack sends the customer's browser here after the payment page:
 *   /checkout/callback?reference=JD-...&trxref=JD-...
 *
 * The URL itself proves nothing (anyone can type it), so we VERIFY with
 * Paystack before showing "paid". Then:
 * - paid           -> tracking page with a "Payment received" banner
 * - anything else  -> back to checkout with "Try again" (cart untouched)
 */
export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? request.nextUrl.searchParams.get("trxref");
  if (!reference || !/^JD-[0-9a-f-]{36}$/i.test(reference)) redirect("/checkout?payment=failed");

  const result = await confirmPayment(reference, "callback");

  if (result.state === "paid" || result.state === "already_paid") {
    redirect(`/track/${result.trackingToken}?paid=1`);
  }
  if (result.state === "error" && result.trackingToken) {
    // Couldn't reach Paystack to check. The tracking page re-checks on load,
    // and the webhook will also confirm it, so send them there, not to "failed".
    redirect(`/track/${result.trackingToken}?checking=1`);
  }
  redirect(`/checkout?payment=${result.state === "amount_mismatch" ? "problem" : "failed"}`);
}
