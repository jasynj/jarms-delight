"use client";

import { useState } from "react";
import { MAX_QTY } from "@/lib/cart-store";
import { formatNaira } from "@/lib/money";
import { changeQty } from "@/lib/use-cart";

/**
 * Quantity picker + "Add to cart" for the product page.
 *
 * - The total on the button (price x quantity) is for display only. The cart
 *   stores just the variant id and quantity, and checkout recalculates every
 *   price on the server.
 * - Desktop: the button sits under the quantity.
 *   Phones (768px and below): the same button sits in a bar fixed to the bottom
 *   of the screen, so it's always within thumb reach.
 *
 * Toppings and the kitchen note are NOT here yet: the cart only holds
 * "variant id -> quantity", and a parfait with almonds has to be a different
 * cart line from a plain one. Both arrive with the cart/checkout slice.
 */
export function AddToCart({
  variantId,
  fullName,
  priceKobo,
  soldOut,
}: {
  variantId: string;
  fullName: string;
  priceKobo: number;
  soldOut: boolean;
}) {
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState("");

  if (soldOut) {
    return (
      <button
        type="button"
        disabled
        className="mt-[22px] flex h-[54px] w-full cursor-not-allowed items-center justify-center rounded-full bg-[#bdb3b7] text-[17px] font-bold text-white"
      >
        Sold out
      </button>
    );
  }

  function add() {
    changeQty(variantId, qty);
    setMessage(`Added ${qty} × ${fullName} to your cart.`);
  }

  const button = (className: string) => (
    <button
      type="button"
      onClick={add}
      className={`h-[54px] w-full items-center justify-between rounded-full bg-brand px-[22px] text-[17px] font-bold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${className}`}
    >
      <span>Add to cart</span>
      <span>{formatNaira(priceKobo * qty)}</span>
    </button>
  );

  return (
    <>
      <h2 className="mb-2.5 mt-[26px] text-[15px] font-bold">Quantity</h2>
      <div className="inline-flex items-center rounded-full border border-line">
        <QtyButton label="One less" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
          −
        </QtyButton>
        <b className="min-w-[34px] text-center text-[17px]" aria-live="polite">
          {qty}
        </b>
        <QtyButton label="One more" disabled={qty >= MAX_QTY} onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}>
          +
        </QtyButton>
      </div>

      {/* Toppings (parfait only) and "Note for the kitchen" go here with the cart slice. */}

      {button("mt-[22px] hidden min-[769px]:flex")}
      <p className="mt-2 min-h-5 text-sm text-brand-dark" aria-live="polite">
        {message}
      </p>

      {/* Phones: fixed bar. z-[5] keeps it under the mobile menu's dimmed backdrop (z-10). */}
      <div className="fixed inset-x-0 bottom-0 z-[5] border-t border-line bg-white px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5 min-[769px]:hidden">
        {button("flex")}
      </div>
    </>
  );
}

function QtyButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="size-[46px] rounded-full text-[22px] hover:bg-offwhite disabled:cursor-not-allowed disabled:opacity-35"
    >
      {children}
    </button>
  );
}
