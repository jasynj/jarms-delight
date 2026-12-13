"use client";

import { useEffect } from "react";
import { clearCart } from "@/lib/use-cart";
import { forgetAttempt } from "@/lib/checkout-attempt";

/**
 * Rendered only on the tracking page of an order the SERVER has confirmed as
 * paid. Empties the cart then, and not before: if payment fails, the
 * customer keeps their cart and can try again.
 */
export function ClearCartOnPaid() {
  useEffect(() => {
    clearCart();
    forgetAttempt();
  }, []);
  return null;
}
