"use server";

import { InvalidCartError, parseCartInput, priceCart, type PricedCart } from "@/lib/pricing";

/**
 * Called from the cart page (a Client Component) to get prices from the server.
 *
 * Server Functions can be called by anyone with a POST request, not just our
 * page, so the input is treated as untrusted and checked strictly. This one
 * only READS public prices, so it needs no login.
 */
export async function priceCartAction(
  lines: unknown
): Promise<{ ok: true; cart: PricedCart } | { ok: false; error: string }> {
  try {
    return { ok: true, cart: await priceCart(parseCartInput(lines)) };
  } catch (e) {
    if (e instanceof InvalidCartError) {
      return { ok: false, error: "Something in your cart looks wrong. Please empty it and add items again." };
    }
    console.error(e);
    return { ok: false, error: "We couldn't load prices. Check your connection and try again." };
  }
}
