import { createPublicClient } from "@/lib/supabase/public";
import { lineKey, MAX_LINES, MAX_NOTE, MAX_QTY, MAX_TOPPING } from "@/lib/cart-store";

/**
 * SERVER-ONLY pricing. This is the one place a cart's money is worked out.
 *
 * Rules (non-negotiable for this project):
 * - Prices come from a FRESH database read, never the cached menu and never
 *   the browser. The browser only sends ids, counts and notes.
 * - Anything that can't be sold right now (size hidden or sold out, topping
 *   hidden/out today/not allowed on that product) marks the line with a
 *   problem, and that line is NOT counted in the subtotal.
 * - Input that breaks the limits (e.g. 6 almonds, qty 500) can only come from
 *   someone editing requests by hand, so it is rejected outright.
 *
 * Checkout will call priceCart() again right before creating the order and the
 * Paystack payment, so the amount charged is always this server's number.
 */

export type CartLineInput = {
  variantId: string;
  qty: number;
  toppings: Record<string, number>;
  note: string;
};

export type PricedTopping = {
  id: string;
  name: string;
  count: number; // per item
  unitPriceKobo: number;
};

export type PricedLine = {
  key: string;
  variantId: string;
  slug: string | null;
  name: string; // "Parfait"
  label: string; // "330 ml"
  category: string;
  imageUrl: string | null;
  qty: number;
  note: string;
  basePriceKobo: number; // the size alone
  toppings: PricedTopping[];
  itemPriceKobo: number; // size + toppings, for ONE item
  lineTotalKobo: number; // itemPriceKobo x qty
  problem: string | null; // null = OK to buy
};

export type PricedCart = {
  lines: PricedLine[];
  subtotalKobo: number; // only lines without a problem
  hasProblems: boolean;
};

export class InvalidCartError extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Strict check of what the browser sent. Throws InvalidCartError if anything is off. */
export function parseCartInput(value: unknown): CartLineInput[] {
  if (!Array.isArray(value) || value.length > MAX_LINES) throw new InvalidCartError("Bad cart");
  return value.map((raw) => {
    if (!raw || typeof raw !== "object") throw new InvalidCartError("Bad line");
    const { variantId, qty, toppings, note } = raw as Record<string, unknown>;
    if (typeof variantId !== "string" || !UUID.test(variantId)) throw new InvalidCartError("Bad size");
    if (!Number.isInteger(qty) || (qty as number) < 1 || (qty as number) > MAX_QTY)
      throw new InvalidCartError("Bad quantity");
    if (typeof note !== "string" || note.trim().length > MAX_NOTE) throw new InvalidCartError("Bad note");
    if (!toppings || typeof toppings !== "object" || Array.isArray(toppings))
      throw new InvalidCartError("Bad toppings");
    const tops: Record<string, number> = {};
    for (const [id, n] of Object.entries(toppings)) {
      if (!UUID.test(id)) throw new InvalidCartError("Bad topping");
      if (!Number.isInteger(n) || n < 1 || n > MAX_TOPPING) throw new InvalidCartError("Bad topping count");
      tops[id] = n;
    }
    return { variantId, qty: qty as number, toppings: tops, note: note.trim() };
  });
}

export async function priceCart(input: CartLineInput[]): Promise<PricedCart> {
  if (input.length === 0) return { lines: [], subtotalKobo: 0, hasProblems: false };

  const supabase = createPublicClient();
  const variantIds = [...new Set(input.map((l) => l.variantId))];
  const toppingIds = [...new Set(input.flatMap((l) => Object.keys(l.toppings)))];

  // The anonymous client only sees ACTIVE products/sizes/toppings (RLS), so a
  // hidden one simply doesn't come back and is reported as "no longer on the menu".
  const [variantsRes, toppingsRes] = await Promise.all([
    supabase
      .from("product_variants")
      .select("id, label, slug, price_kobo, is_available, is_active, product:products(name, category, image_url, is_active, allows_toppings)")
      .in("id", variantIds),
    toppingIds.length
      ? supabase.from("toppings").select("id, name, price_kobo, is_available, is_active").in("id", toppingIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (variantsRes.error) throw new Error(`Could not price the cart: ${variantsRes.error.message}`);
  if (toppingsRes.error) throw new Error(`Could not price the cart: ${toppingsRes.error.message}`);

  const variants = new Map(variantsRes.data.map((v) => [v.id, v]));
  const toppings = new Map((toppingsRes.data ?? []).map((t) => [t.id, t]));

  const lines = input.map((l): PricedLine => {
    const v = variants.get(l.variantId);
    // Supabase types a to-one join loosely; normalise it to one object.
    const product = v ? (Array.isArray(v.product) ? v.product[0] : v.product) : null;
    const key = lineKey(l.variantId, l.toppings, l.note);

    if (!v || !product || !v.is_active || !product.is_active) {
      return {
        key, variantId: l.variantId, slug: null, name: "Item", label: "", category: "",
        imageUrl: null, qty: l.qty, note: l.note, basePriceKobo: 0, toppings: [],
        itemPriceKobo: 0, lineTotalKobo: 0, problem: "No longer on the menu. Please remove it.",
      };
    }

    let problem: string | null = v.is_available ? null : "Sold out today. Please remove it.";
    const priced: PricedTopping[] = [];
    for (const [id, count] of Object.entries(l.toppings)) {
      const t = toppings.get(id);
      if (!product.allows_toppings) {
        problem ??= "This item can't have toppings. Please remove it and add it again.";
        continue;
      }
      if (!t || !t.is_active) {
        problem ??= "A topping is no longer offered. Please remove it and add it again.";
        continue;
      }
      if (!t.is_available) problem ??= `${t.name} is out today. Please remove it and add it again.`;
      priced.push({ id, name: t.name, count, unitPriceKobo: t.price_kobo });
    }

    // All whole kobo: integers in, integers out. No floats anywhere.
    const itemPriceKobo = v.price_kobo + priced.reduce((s, t) => s + t.unitPriceKobo * t.count, 0);
    return {
      key,
      variantId: v.id,
      slug: v.slug,
      name: product.name,
      label: v.label,
      category: product.category,
      imageUrl: product.image_url,
      qty: l.qty,
      note: l.note,
      basePriceKobo: v.price_kobo,
      toppings: priced,
      itemPriceKobo,
      lineTotalKobo: itemPriceKobo * l.qty,
      problem,
    };
  });

  return {
    lines,
    subtotalKobo: lines.reduce((s, l) => s + (l.problem ? 0 : l.lineTotalKobo), 0),
    hasProblems: lines.some((l) => l.problem),
  };
}
