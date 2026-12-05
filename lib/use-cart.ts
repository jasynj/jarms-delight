"use client";

import { useSyncExternalStore } from "react";
import {
  changeQty,
  getServerSnapshot,
  getSnapshot,
  subscribe,
} from "@/lib/cart-store";

/** Current cart (variantId -> qty). Re-renders when the cart changes. */
export function useCart() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useCartCount() {
  const cart = useCart();
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

export { changeQty };
