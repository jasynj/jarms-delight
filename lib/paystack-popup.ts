/**
 * Loads Paystack's InlineJS popup (browser only) from Paystack's own CDN.
 * Docs: https://paystack.com/docs/developer-tools/inlinejs/
 *
 * Loaded only on the checkout page, once, so other pages stay light.
 * The popup opens over our page, so the customer never leaves checkout.
 * We only use resumeTransaction(access_code): the amount was already set by
 * OUR server when it initialized the payment, so the browser can't change it.
 */
const SRC = "https://js.paystack.co/v2/inline.js";

export type PaystackCallbacks = {
  onSuccess?: (tx: { reference: string; status?: string }) => void;
  onCancel?: () => void;
  onLoad?: () => void;
  onError?: (e: { message?: string }) => void;
};
type PaystackPopup = { resumeTransaction: (accessCode: string, callbacks?: PaystackCallbacks) => unknown };
type PaystackCtor = new () => PaystackPopup;

let loading: Promise<PaystackCtor> | null = null;

export function loadPaystack(): Promise<PaystackCtor> {
  const w = window as unknown as { PaystackPop?: PaystackCtor };
  if (w.PaystackPop) return Promise.resolve(w.PaystackPop);
  loading ??= new Promise<PaystackCtor>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (w.PaystackPop ? resolve(w.PaystackPop) : reject(new Error("Paystack did not load")));
    s.onerror = () => reject(new Error("Paystack did not load"));
    document.head.appendChild(s);
  }).catch((e) => {
    loading = null; // allow a retry on the next Pay press
    throw e;
  });
  return loading;
}
