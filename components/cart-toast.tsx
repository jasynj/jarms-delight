"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { hideCartMessage, useCartMessage } from "@/lib/cart-toast";

const SHOW_MS = 6000;

/**
 * Draws the cart message (see lib/cart-toast.ts). It stays in the page all the
 * time and slides in and out with CSS; role="status" makes screen readers read
 * each new message without stealing focus.
 */
export function CartToast() {
  const { message, open } = useCartMessage();
  const path = usePathname();
  const id = message?.id;

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(hideCartMessage, SHOW_MS);
    return () => clearTimeout(t);
  }, [open, id]);

  // Product pages have an "Add to cart" bar fixed to the bottom on phones: sit above it.
  const aboveBar = path.startsWith("/menu/");

  return (
    <div
      className={`site-chrome pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 min-[769px]:bottom-6 ${
        aboveBar ? "bottom-24" : "bottom-[calc(16px+env(safe-area-inset-bottom))]"
      }`}
    >
      <div
        className={`flex w-full max-w-[440px] items-center justify-between gap-3 rounded-[16px] bg-ink py-2 pl-4 pr-2 text-white shadow-[0_12px_24px_rgba(43,32,36,0.25)] transition-[translate,opacity,visibility] duration-250 ease-out motion-reduce:transition-none ${
          open ? "pointer-events-auto visible translate-y-0 opacity-100" : "invisible translate-y-6 opacity-0"
        }`}
      >
        <p role="status" className="min-w-0 py-1.5 text-[15px] font-semibold leading-snug">
          {open ? message?.text : <span aria-hidden>{message?.text}</span>}
        </p>
        {message?.undo ? (
          <button
            type="button"
            onClick={() => {
              message.undo?.();
              hideCartMessage();
            }}
            className="h-11 flex-none rounded-full bg-white px-5 text-[15px] font-bold text-ink hover:bg-flamingo"
          >
            Undo
          </button>
        ) : (
          path !== "/cart" && (
            <Link
              href="/cart"
              onClick={hideCartMessage}
              className="inline-flex h-11 flex-none items-center rounded-full bg-white px-5 text-[15px] font-bold text-ink hover:bg-flamingo"
            >
              View cart
            </Link>
          )
        )}
      </div>
    </div>
  );
}
