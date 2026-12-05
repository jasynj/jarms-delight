/**
 * The cart, kept in the browser's localStorage so it survives a refresh.
 *
 * It stores ONLY variant ids and quantities, never prices or names. Prices are
 * looked up fresh on the server at checkout, so someone editing their
 * localStorage can't change what they pay.
 *
 * This is a tiny "external store": React reads it with useSyncExternalStore
 * (see lib/use-cart.ts). On the server there is no localStorage,
 * so the server always renders an empty cart; the browser then fills it in.
 */

export type Cart = Readonly<Record<string, number>>; // variantId -> quantity

const STORAGE_KEY = "jarms-cart-v1";
export const MAX_QTY = 50; // guards against typos like 500; the server checks again
const EMPTY: Cart = {};

let cart: Cart = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    cart = clean(parsed);
  } catch {
    cart = EMPTY; // corrupted or blocked storage: start with an empty cart
  }
}

/** Only keep entries that look valid: string id -> whole number 1..MAX_QTY. */
function clean(value: unknown): Cart {
  if (!value || typeof value !== "object") return EMPTY;
  const out: Record<string, number> = {};
  for (const [id, qty] of Object.entries(value)) {
    if (Number.isInteger(qty) && qty > 0) out[id] = Math.min(qty, MAX_QTY);
  }
  return out;
}

function save(next: Cart) {
  cart = next; // a NEW object each time, so React notices the change
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Private mode or full storage: the cart still works until the tab closes.
  }
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): Cart {
  load();
  return cart;
}

export function getServerSnapshot(): Cart {
  return EMPTY;
}

export function changeQty(variantId: string, delta: number) {
  load();
  const qty = Math.max(0, Math.min(MAX_QTY, (cart[variantId] ?? 0) + delta));
  const next = { ...cart };
  if (qty === 0) delete next[variantId];
  else next[variantId] = qty;
  save(next);
}
