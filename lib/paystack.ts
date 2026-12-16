import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Paystack, server side only (the secret key must never reach a browser).
 * Docs: https://paystack.com/docs/payments/accept-payments
 * We initialize every payment here (amount from the database), then the
 * browser opens it as a popup with the access_code (InlineJS). The
 * authorization_url / callback_url redirect is kept as a fallback.
 *
 * Amounts are in KOBO, which is also what Paystack uses for NGN, so no
 * conversion and no floats.
 */
const API = "https://api.paystack.co";

function secretKey() {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("Missing PAYSTACK_SECRET_KEY. Add it to .env.local and restart `npm run dev`.");
  // Belt and braces: refuse live keys everywhere except the real live site,
  // so a laptop or a Vercel preview link can never charge a real card.
  // VERCEL_ENV is set by Vercel ("production" | "preview" | "development");
  // on a laptop it's missing and NODE_ENV decides.
  const isLiveSite = process.env.VERCEL_ENV
    ? process.env.VERCEL_ENV === "production"
    : process.env.NODE_ENV === "production";
  if (!isLiveSite && !key.startsWith("sk_test_")) {
    throw new Error("Use a Paystack TEST secret key (sk_test_...) outside the live site.");
  }
  return key;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secretKey()}`, "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000), // don't hang the customer if Paystack is slow
  });
  const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !body?.status || !body.data) {
    throw new Error(`Paystack ${path} failed: ${res.status} ${body?.message ?? ""}`);
  }
  return body.data;
}

/** Starts a payment. The browser opens access_code in the popup (or authorization_url as a fallback). */
export function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  cancelUrl: string;
  orderNumber: number;
}) {
  return call<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: {
        order_number: input.orderNumber,
        cancel_action: input.cancelUrl, // where "Cancel payment" on Paystack's page goes
      },
    }),
  });
}

export type VerifiedTransaction = {
  status: string; // "success", "failed", "abandoned", ...
  reference: string;
  amount: number; // kobo
  currency: string;
  paid_at: string | null;
};

/** Asks Paystack directly what happened. The only thing we trust for "paid". */
export function verifyTransaction(reference: string) {
  return call<VerifiedTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

/**
 * Webhooks: Paystack signs the raw body with our secret key (HMAC SHA-512).
 * If the signature doesn't match, the request didn't come from Paystack.
 * timingSafeEqual avoids leaking how many characters matched.
 */
export function isValidSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = createHmac("sha512", secretKey()).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
