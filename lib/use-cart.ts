"use client";

import { useSyncExternalStore } from "react";
import { getServerSnapshot, getSnapshot, plainKey, subscribe } from "@/lib/cart-store";

/** Current cart (a list of lines). Re-renders when the cart changes. */
export function useCart() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Total number of items, for the header badge. */
export function useCartCount() {
  return useCart().reduce((sum, line) => sum + line.qty, 0);
}

/** Quantity of the plain version (no toppings, no note) of one size, for menu cards. */
export function usePlainQty(variantId: string) {
  const key = plainKey(variantId);
  return useCart().find((l) => l.key === key)?.qty ?? 0;
}

export {
  addLine,
  changeLineQty,
  changePlainQty,
  clearCart,
  removeLine,
} from "@/lib/cart-store";
