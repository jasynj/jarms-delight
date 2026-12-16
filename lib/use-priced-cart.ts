"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { priceCartAction } from "@/app/cart/actions";
import type { Cart } from "@/lib/cart-store";
import type { PricedCart } from "@/lib/pricing";
import { useCart } from "@/lib/use-cart";

type Priced = { signature: string; cart: PricedCart } | { signature: string; error: string };

const noop = () => () => {};

/**
 * The cart plus its prices FROM THE SERVER, re-fetched whenever the cart
 * changes. An answer for an older version of the cart is ignored (tap +
 * three times quickly and only the last answer counts).
 *
 * - mounted: false during the server render and hydration. The cart lives in
 *   localStorage, so until then we can't know if it's empty; show a skeleton.
 * - fresh: the prices shown match the cart as it is right now.
 * - refresh(): ask again (e.g. after the server said a price changed).
 */
export function usePricedCart() {
  const cart = useCart();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [priced, setPriced] = useState<Priced | null>(null);
  const [nonce, setNonce] = useState(0);
  const signature = JSON.stringify(cart);

  useEffect(() => {
    if (cart.length === 0) return;
    let current = true;
    priceCartAction(toInput(cart))
      .then((res) => {
        if (current) setPriced(res.ok ? { signature, cart: res.cart } : { signature, error: res.error });
      })
      .catch(() => {
        if (current) setPriced({ signature, error: "We couldn't load prices. Check your connection and try again." });
      });
    return () => {
      current = false; // the cart changed again before this answer arrived
    };
  }, [cart, signature, nonce]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  return {
    cart,
    mounted,
    priced: priced && "cart" in priced ? priced.cart : null,
    error: priced && "error" in priced ? priced.error : null,
    fresh: priced?.signature === signature,
    refresh,
  };
}

/** Only ids, counts and notes go to the server. Never prices. */
export function toInput(cart: Cart) {
  return cart.map(({ variantId, qty, toppings, note }) => ({ variantId, qty, toppings, note }));
}
