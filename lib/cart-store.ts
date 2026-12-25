/**
 * The cart, kept in the browser's localStorage so it survives a refresh.
 *
 * Each cart LINE is one "thing the kitchen makes":
 *   size (variantId) + toppings (toppingId -> count per item) + note, times qty.
 * Two parfaits that differ in toppings or note are two lines, because the
 * kitchen makes them differently and they cost different amounts.
 *
 * It stores ONLY ids, counts and the note, never prices or names. Prices are
 * looked up fresh on the server (lib/pricing.ts), so someone editing their
 * localStorage can't change what they pay. The limits below are checked again
 * on the server for the same reason.
 *
 * This is a tiny "external store": React reads it with useSyncExternalStore
 * (see lib/use-cart.ts). On the server there is no localStorage, so the server
 * always renders an empty cart; the browser then fills it in.
 */

export const MAX_QTY = 50; // per line; guards against typos like 500
export const MAX_TOPPING = 5; // of each topping, per item (matches the database check)
export const MAX_NOTE = 200; // characters (matches the database check)
export const MAX_LINES = 30; // a cart bigger than this is almost certainly a bug or abuse

export type Toppings = Readonly<Record<string, number>>; // toppingId -> count per item

export type CartLine = Readonly<{
  key: string; // identity of the line: same size + toppings + note = same key
  variantId: string;
  qty: number;
  toppings: Toppings;
  note: string;
}>;

export type Cart = readonly CartLine[];

const STORAGE_KEY = "jarms-cart-v2";
const OLD_STORAGE_KEY = "jarms-cart-v1"; // { variantId: qty } from before toppings
const EMPTY: Cart = [];

let cart: Cart = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

/**
 * Builds the line key. Toppings are sorted so {a:1,b:2} and {b:2,a:1} give the
 * same key, and the note is trimmed so "no nuts" and "no nuts " merge.
 */
export function lineKey(variantId: string, toppings: Toppings, note: string): string {
  const tops = Object.entries(toppings)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([variantId, tops, note.trim()]);
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      cart = clean(JSON.parse(raw));
      return;
    }
    // One-time move from the old "variantId -> qty" cart, so nobody loses
    // what they already added.
    const old: unknown = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY) ?? "{}");
    const lines: unknown[] = [];
    if (old && typeof old === "object" && !Array.isArray(old)) {
      for (const [variantId, qty] of Object.entries(old)) {
        lines.push({ variantId, qty, toppings: {}, note: "" });
      }
    }
    cart = clean(lines);
    localStorage.removeItem(OLD_STORAGE_KEY);
    if (cart.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch {
    cart = EMPTY; // corrupted or blocked storage: start with an empty cart
  }
}

/** Only keep lines that look valid; clamp numbers; merge duplicates. */
export function clean(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const byKey = new Map<string, CartLine>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const { variantId, qty, toppings, note } = raw as Record<string, unknown>;
    if (typeof variantId !== "string" || !variantId) continue;
    if (!Number.isInteger(qty) || (qty as number) < 1) continue;

    const tops: Record<string, number> = {};
    if (toppings && typeof toppings === "object" && !Array.isArray(toppings)) {
      for (const [id, n] of Object.entries(toppings)) {
        if (Number.isInteger(n) && n > 0) tops[id] = Math.min(n, MAX_TOPPING);
      }
    }
    const text = typeof note === "string" ? note.trim().slice(0, MAX_NOTE) : "";
    const key = lineKey(variantId, tops, text);
    const prev = byKey.get(key)?.qty ?? 0;
    byKey.set(key, {
      key,
      variantId,
      qty: Math.min(MAX_QTY, prev + (qty as number)),
      toppings: tops,
      note: text,
    });
    if (byKey.size >= MAX_LINES) break;
  }
  return [...byKey.values()];
}

function save(next: Cart) {
  cart = next; // a NEW array each time, so React notices the change
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Private mode or full storage: the cart still works until the tab closes.
  }
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the cart: reload it so both tabs agree.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    loaded = false;
    load();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getSnapshot(): Cart {
  load();
  return cart;
}

export function getServerSnapshot(): Cart {
  return EMPTY;
}

/**
 * Adds qty of (size + toppings + note). If an identical line exists, it just
 * gets bigger; otherwise a new line is added.
 * Returns false if the cart is full (MAX_LINES different lines).
 */
export function addLine(variantId: string, qty: number, toppings: Toppings = {}, note = ""): boolean {
  load();
  const key = lineKey(variantId, toppings, note);
  if (!cart.some((l) => l.key === key) && cart.length >= MAX_LINES) return false;
  save(clean([...cart, { variantId, qty, toppings, note }]));
  return true;
}

/** Changes one line's quantity by delta. Reaching 0 removes the line. */
export function changeLineQty(key: string, delta: number) {
  load();
  save(
    cart.flatMap((l) => {
      if (l.key !== key) return [l];
      const qty = Math.min(MAX_QTY, l.qty + delta);
      return qty <= 0 ? [] : [{ ...l, qty }];
    })
  );
}

/** Puts a removed line back where it was (Undo). If the same thing was added again meanwhile, they merge. */
export function restoreLine(line: CartLine, index: number) {
  load();
  save(clean([...cart.slice(0, index), line, ...cart.slice(index)]));
}

export function removeLine(key: string) {
  load();
  save(cart.filter((l) => l.key !== key));
}

/** The menu cards' quick +/- works on the plain line (no toppings, no note). */
export function plainKey(variantId: string) {
  return lineKey(variantId, {}, "");
}

/** Returns false if the cart is full. */
export function changePlainQty(variantId: string, delta: number): boolean {
  load();
  const key = plainKey(variantId);
  if (cart.some((l) => l.key === key)) changeLineQty(key, delta);
  else if (delta > 0) return addLine(variantId, delta);
  return true;
}

/** After checkout, or if the customer empties it. */
export function clearCart() {
  load();
  save(EMPTY);
}
