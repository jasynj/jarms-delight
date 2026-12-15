import { createAdminClient } from "@/lib/supabase/admin";
import { confirmPayment } from "@/lib/confirm-payment";
import { isValidSignature } from "@/lib/paystack";

/**
 * Paystack calls this from ITS servers when a payment succeeds, even if the
 * customer closed their browser before coming back to us. Set the URL in the
 * Paystack dashboard (Settings, API Keys & Webhooks) once the site is live:
 *   https://<our domain>/api/paystack/webhook
 * Paystack can't reach localhost, so locally it's tested by POSTing events
 * signed with the TEST secret key (done 15 Dec: bad signature, wrong amount,
 * unknown reference, first delivery and a resend all behaved).
 *
 * Steps: check the signature on the RAW body -> save the event once
 * (paystack_events.event_key is unique, so a resent, already handled event
 * is ignored) ->
 * confirm with Paystack's verify API (same logic as the callback) -> 200.
 */
export async function POST(request: Request) {
  const raw = await request.text(); // raw text: the signature is over these exact bytes
  if (!isValidSignature(raw, request.headers.get("x-paystack-signature"))) {
    return new Response("Invalid signature", { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string; id?: number } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const type = event.event ?? "unknown";
  const reference = event.data?.reference ?? null;

  const supabase = createAdminClient();
  const eventKey = `${type}:${reference ?? event.data?.id ?? "none"}`;
  const { error: insertError } = await supabase.from("paystack_events").insert({
    event_key: eventKey,
    event_type: type,
    reference,
    payload: event,
  });
  if (insertError) {
    if (insertError.code !== "23505") {
      console.error(insertError);
      return new Response("Could not save event", { status: 500 }); // Paystack will retry
    }
    // 23505 = we've seen this event before. If it was fully handled, say OK so
    // Paystack stops resending. If an earlier try failed half way
    // (processed_at still empty), handle it again now.
    const { data: seen } = await supabase
      .from("paystack_events")
      .select("processed_at")
      .eq("event_key", eventKey)
      .single();
    if (seen?.processed_at) return new Response("Already handled", { status: 200 });
  }

  if (type === "charge.success" && reference) {
    const result = await confirmPayment(reference, "webhook");
    if (result.state === "error") {
      return new Response("Could not confirm yet", { status: 500 }); // retry later
    }
  }

  await supabase
    .from("paystack_events")
    .update({ processed_at: new Date().toISOString() })
    .eq("event_key", eventKey);
  return new Response("OK", { status: 200 });
}
