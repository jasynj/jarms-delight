"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * "Track my order": order number + the phone used at checkout -> the order's
 * private /track/<token> page.
 *
 * Privacy and guessing:
 * - Nothing about an order is shown until BOTH match; then we only redirect.
 * - Wrong number, wrong phone and "no such order" all get the same message,
 *   so nobody can learn which order numbers exist.
 * - 5 tries per 10 minutes per visitor and per order number (stored in the
 *   database, because serverless functions don't share memory).
 * - Every attempt takes at least ~600 ms, so timing doesn't give a hint either.
 */
export type TrackState = { error: string | null; orderNumber?: string; phone?: string };

const NO_MATCH = "We couldn't find an order with those details. Check the order number and the phone number you used at checkout.";
const LIMITED = "Too many tries. Please wait 10 minutes, or message us on WhatsApp with your order number.";

/** "#1015" / "1015" -> 1015 */
function parseOrderNumber(raw: string): number | null {
  const m = raw.trim().match(/^#?\s*(\d{1,9})$/);
  return m ? Number(m[1]) : null;
}

/** "0803 123 4567", "+234 803...", "234803...", "803..." -> "8031234567" */
function normalisePhone10(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  const ten = d.startsWith("234") ? d.slice(3) : d.startsWith("0") ? d.slice(1) : d;
  return /^[789]\d{9}$/.test(ten) ? ten : null;
}

export async function lookUpOrder(_prev: TrackState, form: FormData): Promise<TrackState> {
  const started = Date.now();
  const orderRaw = String(form.get("orderNumber") ?? "").slice(0, 20);
  const phoneRaw = String(form.get("phone") ?? "").slice(0, 30);
  const keep = { orderNumber: orderRaw, phone: phoneRaw };

  const orderNumber = parseOrderNumber(orderRaw);
  const phone10 = normalisePhone10(phoneRaw);
  if (!orderNumber) return { error: "Enter your order number, like 1015.", ...keep };
  if (!phone10) return { error: "Enter the Nigerian phone number you used at checkout, like 0803 123 4567.", ...keep };

  // Hash of the visitor's IP: enough to rate-limit, without storing the IP.
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const ipHash = createHash("sha256").update(`jarms-track:${ip}`).digest("hex");

  let result = "error";
  let token: string | null = null;
  try {
    const { data, error } = await createAdminClient()
      .rpc("track_lookup", { p_ip_hash: ipHash, p_order_number: orderNumber, p_phone10: phone10 })
      .single<{ result: string; tracking_token: string | null }>();
    if (error) throw error;
    result = data.result;
    token = data.tracking_token;
  } catch (e) {
    console.error("track_lookup failed", e);
  }

  // Same minimum time for every answer.
  const wait = 600 - (Date.now() - started);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));

  if (result === "ok" && token) redirect(`/track/${token}`);
  if (result === "limited") return { error: LIMITED, ...keep };
  if (result === "error") return { error: "Something went wrong on our side. Please try again in a minute.", ...keep };
  return { error: NO_MATCH, ...keep };
}
