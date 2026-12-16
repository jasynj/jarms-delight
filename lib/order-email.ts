import "server-only";
import { formatNaira } from "@/lib/money";
import { formatDate, formatTime } from "@/lib/store-hours";
import { createAdminClient } from "@/lib/supabase/admin";
import { WHATSAPP_DISPLAY, whatsappLink } from "@/lib/contact";

/*
 * "Order #1025 confirmed" email, sent once when an order becomes paid.
 *
 * - Called from confirmPayment (verify callback AND Paystack webhook). The
 *   database decides who sends: one UPDATE ... WHERE confirmation_email_sent_at
 *   IS NULL. Only the caller that wins that update sends, so a repeated
 *   webhook never sends a second email.
 * - Never throws. Email trouble must never break checkout or payment.
 * - Optional ORDER_EMAIL_REPLY_TO: where customer replies go.
 * - No RESEND_API_KEY / ORDER_EMAIL_FROM: skipped, with one warning per
 *   server instance. Orders still work exactly as before.
 * - Uses Resend's HTTP API directly (no extra package). Resend also gets an
 *   Idempotency-Key per order, as a second guard against duplicates.
 * - Everything the customer typed is HTML-escaped before it goes in the email.
 */

type EmailOrder = {
  id: string;
  order_number: number;
  tracking_token: string;
  customer_name: string;
  customer_email: string;
  fulfillment_type: "delivery" | "pickup";
  area_name: string | null;
  delivery_address: string | null;
  delivery_landmark: string | null;
  pickup_location_name: string | null;
  pickup_address: string | null;
  place: { opens_at: string; closes_at: string } | null;
  scheduled_date: string | null;
  subtotal_kobo: number;
  delivery_fee_kobo: number;
  total_kobo: number;
  paid_at: string | null;
  items: {
    product_name: string;
    variant_label: string;
    quantity: number;
    line_total_kobo: number;
    note: string | null;
    toppings: { topping_name: string; quantity: number }[];
  }[];
};

export type Email = { to: string; subject: string; html: string; text: string };
export type Transport = (email: Email & { from: string; idempotencyKey: string }) => Promise<void>;

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

/** j***@gmail.com: enough for the customer to recognise, useless to anyone else. */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "your email";
  return `${user[0]}***@${domain}`;
}

/** Where the "Track your order" button points. Only server env vars, never the request. */
export function siteUrl(): string | null {
  const fromEnv = process.env.SITE_URL?.replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const host = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  if (host) return `https://${host}`;
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  return null;
}

export function buildOrderEmail(o: EmailOrder, base: string): Email {
  const trackUrl = `${base}/track/${o.tracking_token}`;
  const lookupUrl = `${base}/track`;
  const day = o.scheduled_date ? formatDate(o.scheduled_date) : null;
  const whatsapp = whatsappLink(`Hello Jarms Delight, about my order #${o.order_number}`);

  const where =
    o.fulfillment_type === "pickup"
      ? {
          title: "Pickup",
          lines: [
            o.pickup_location_name ?? "",
            o.pickup_address ?? "",
            [day, o.place ? `${formatTime(o.place.opens_at)} to ${formatTime(o.place.closes_at)} (Lagos time)` : null]
              .filter(Boolean)
              .join(", "),
          ],
        }
      : {
          title: "Delivery",
          lines: [
            o.delivery_address ?? "",
            o.delivery_landmark ? `Landmark: ${o.delivery_landmark}` : "",
            [o.area_name, day ? `on ${day}` : "as soon as possible"].filter(Boolean).join(", "),
          ],
        };

  const itemText = o.items.map((i) => {
    const tops = i.toppings.length ? ` + ${i.toppings.map((t) => `${t.quantity} ${t.topping_name}`).join(", ")}` : "";
    const note = i.note ? `\n    Note: ${i.note}` : "";
    return `- ${i.quantity} x ${i.product_name} ${i.variant_label}${tops}: ${formatNaira(i.line_total_kobo)}${note}`;
  });

  const text = [
    `Hi ${o.customer_name},`,
    "",
    `Thank you! Your order #${o.order_number} is paid and confirmed.`,
    "",
    ...itemText,
    `Subtotal: ${formatNaira(o.subtotal_kobo)}`,
    `${o.fulfillment_type === "pickup" ? "Pickup" : "Delivery"}: ${o.delivery_fee_kobo ? formatNaira(o.delivery_fee_kobo) : "Free"}`,
    `Total paid: ${formatNaira(o.total_kobo)}`,
    "",
    `${where.title}:`,
    ...where.lines.filter(Boolean).map((l) => `  ${l}`),
    "",
    `Track your order: ${trackUrl}`,
    `Or go to ${lookupUrl} and enter #${o.order_number} with your phone number.`,
    "",
    `Need to change something? WhatsApp us on ${WHATSAPP_DISPLAY}: ${whatsapp}`,
    "",
    "Jarms Delight, Lagos",
  ].join("\n");

  const e = escapeHtml;
  const itemRows = o.items
    .map((i) => {
      const tops = i.toppings.length
        ? `<div style="color:#6b5d66;font-size:14px">+ ${e(i.toppings.map((t) => `${t.quantity} ${t.topping_name}`).join(", "))}</div>`
        : "";
      const note = i.note ? `<div style="color:#6b5d66;font-size:14px">Note: ${e(i.note)}</div>` : "";
      return `<tr><td style="padding:8px 0;border-bottom:1px solid #f0e6ec">${i.quantity} &times; ${e(i.product_name)} ${e(i.variant_label)}${tops}${note}</td><td style="padding:8px 0;border-bottom:1px solid #f0e6ec;text-align:right;white-space:nowrap;vertical-align:top">${formatNaira(i.line_total_kobo)}</td></tr>`;
    })
    .join("");

  const html = `<!doctype html><html><body style="margin:0;background:#faf6f8;font-family:Arial,Helvetica,sans-serif;color:#2a1f27">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<p style="margin:0 0 4px;color:#d63f8c;font-weight:bold;letter-spacing:.5px">JARMS DELIGHT</p>
<div style="background:#fff;border-radius:14px;padding:20px">
<p style="margin:0;font-size:16px">Hi ${e(o.customer_name)}, thank you! Your order is paid and confirmed.</p>
<p style="margin:16px 0 0;color:#6b5d66;font-size:14px">Your order number</p>
<p style="margin:0;font-size:36px;font-weight:bold">#${o.order_number}</p>
<p style="margin:20px 0"><a href="${e(trackUrl)}" style="display:inline-block;background:#d63f8c;color:#fff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:999px">Track your order</a></p>
<p style="margin:0;color:#6b5d66;font-size:14px">You can also go to <a href="${e(lookupUrl)}" style="color:#d63f8c">${e(lookupUrl.replace(/^https?:\/\//, ""))}</a> and enter #${o.order_number} with the phone number you used.</p>
<table role="presentation" style="width:100%;border-collapse:collapse;margin-top:20px;font-size:15px">${itemRows}
<tr><td style="padding:6px 0">Subtotal</td><td style="text-align:right">${formatNaira(o.subtotal_kobo)}</td></tr>
<tr><td style="padding:6px 0">${o.fulfillment_type === "pickup" ? "Pickup" : "Delivery"}</td><td style="text-align:right">${o.delivery_fee_kobo ? formatNaira(o.delivery_fee_kobo) : "Free"}</td></tr>
<tr><td style="padding:6px 0;font-weight:bold">Total paid</td><td style="text-align:right;font-weight:bold">${formatNaira(o.total_kobo)}</td></tr>
</table>
<p style="margin:20px 0 4px;font-weight:bold">${where.title}</p>
<p style="margin:0;font-size:15px;line-height:1.5">${where.lines.filter(Boolean).map(e).join("<br>")}</p>
</div>
<p style="margin:16px 0 0;font-size:14px;color:#6b5d66">Need to change something? <a href="${e(whatsapp)}" style="color:#1f7a4d;font-weight:bold">WhatsApp us on ${WHATSAPP_DISPLAY}</a>.</p>
</div></body></html>`;

  return { to: o.customer_email, subject: `Order #${o.order_number} confirmed, Jarms Delight`, html, text };
}

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
/** ORDER_EMAIL_REPLY_TO, if set and looks like a plain email address. */
export function replyTo(): string | null {
  const v = process.env.ORDER_EMAIL_REPLY_TO?.trim();
  return v && EMAIL.test(v) ? v : null;
}

const resendTransport: Transport = async (m) => {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": m.idempotencyKey,
    },
    body: JSON.stringify({
      from: m.from,
      to: [m.to],
      // Customer hits Reply -> it goes to the business inbox (optional, set in env, never hard-coded).
      ...(replyTo() ? { reply_to: replyTo() } : {}),
      subject: m.subject,
      html: m.html,
      text: m.text,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Resend HTTP ${res.status}`);
};

let warnedOff = false;
/** The sender ("Jarms Delight <orders@…>"), or null when email isn't set up. */
export function emailFrom(): string | null {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ORDER_EMAIL_FROM?.trim();
  if (key && from) return from;
  if (!warnedOff) {
    warnedOff = true;
    console.warn("[order-email] RESEND_API_KEY or ORDER_EMAIL_FROM is not set: order confirmation emails are off.");
  }
  return null;
}

/**
 * Sends the confirmation once. Safe to call any number of times, from any
 * path, at the same moment. Returns what happened (for logs and tests).
 */
export async function sendOrderConfirmation(
  orderId: string,
  transport: Transport = resendTransport,
): Promise<"sent" | "already" | "off" | "too_old" | "failed"> {
  try {
    const from = transport === resendTransport ? emailFrom() : "Test <test@example.com>";
    const base = siteUrl();
    if (!from || !base) return "off";

    const supabase = createAdminClient();
    // Claim the job. Only one caller can flip NULL -> now(). Orders paid more
    // than a day ago are skipped (so adding the key later doesn't email old orders).
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { data: claimed, error: claimError } = await supabase
      .from("orders")
      .update({ confirmation_email_sent_at: new Date().toISOString() })
      .eq("id", orderId)
      .eq("payment_status", "paid")
      .is("confirmation_email_sent_at", null)
      .gte("paid_at", since)
      .select("id");
    if (claimError) throw claimError;
    if (!claimed?.length) return "already";

    const { data: order, error } = await supabase
      .from("orders")
      .select(
        "id, order_number, tracking_token, customer_name, customer_email, fulfillment_type, area_name, delivery_address, delivery_landmark, pickup_location_name, pickup_address, place:pickup_locations(opens_at, closes_at), scheduled_date, subtotal_kobo, delivery_fee_kobo, total_kobo, paid_at, items:order_items(product_name, variant_label, quantity, line_total_kobo, note, toppings:order_item_toppings(topping_name, quantity))",
      )
      .eq("id", orderId)
      .order("created_at", { referencedTable: "order_items" })
      .single<EmailOrder>();
    if (error || !order) throw error ?? new Error("order not found");

    try {
      const email = buildOrderEmail(order, base);
      await transport({ ...email, from, idempotencyKey: `order-confirmation/${order.id}` });
      return "sent";
    } catch (e) {
      // Give the job back, so the next confirm (e.g. the webhook) can retry.
      await supabase.from("orders").update({ confirmation_email_sent_at: null }).eq("id", orderId);
      throw e;
    }
  } catch (e) {
    console.error("[order-email] failed", e instanceof Error ? e.message : e);
    return "failed";
  }
}
