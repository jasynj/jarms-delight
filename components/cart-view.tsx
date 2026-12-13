"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { priceCartAction } from "@/app/cart/actions";
import type { Cart } from "@/lib/cart-store";
import { MAX_QTY } from "@/lib/cart-store";
import { formatNaira } from "@/lib/money";
import type { PricedCart, PricedLine } from "@/lib/pricing";
import { productImage } from "@/lib/product-images";
import { changeLineQty, removeLine, useCart } from "@/lib/use-cart";

type Priced = { signature: string; cart: PricedCart } | { signature: string; error: string };

/** The exact cart a price answer belongs to. */
const signatureOf = (cart: Cart) => JSON.stringify(cart);

const noop = () => () => {};

/**
 * Shows the cart with prices from the server.
 *
 * Every time the cart changes, we ask the server to price it again. While an
 * answer is on its way the old numbers are shown faded, and an answer for an
 * older version of the cart is ignored (if you tap + three times quickly, only
 * the last answer counts).
 */
export function CartView() {
  const cart = useCart();
  // false on the server and during hydration, true after. Without this the
  // page would flash "Your cart is empty" before localStorage is read.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [priced, setPriced] = useState<Priced | null>(null);
  const signature = signatureOf(cart);

  useEffect(() => {
    if (cart.length === 0) return;
    let current = true;
    priceCartAction(cart.map(({ variantId, qty, toppings, note }) => ({ variantId, qty, toppings, note })))
      .then((res) => {
        if (current) setPriced(res.ok ? { signature, cart: res.cart } : { signature, error: res.error });
      })
      .catch(() => {
        if (current) setPriced({ signature, error: "We couldn't load prices. Check your connection and try again." });
      });
    return () => {
      current = false; // the cart changed again before this answer arrived
    };
  }, [cart, signature]);

  if (!mounted) return <CartSkeleton />;

  if (cart.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted">Your cart is empty.</p>
        <Link
          href="/menu"
          className="mt-5 inline-flex h-12 items-center rounded-full bg-brand px-6 font-bold text-white hover:bg-brand-dark"
        >
          Browse the menu
        </Link>
      </div>
    );
  }

  if (!priced) return <CartSkeleton />;

  const fresh = priced.signature === signature;
  if ("error" in priced) {
    return (
      <p role="alert" className="mt-4 rounded-xl border border-brand-dark/30 bg-[#fff1f8] p-4 text-brand-dark">
        {priced.error}
      </p>
    );
  }

  const byKey = new Map(priced.cart.lines.map((l) => [l.key, l]));

  return (
    <div className={fresh ? "" : "opacity-60 transition-opacity"} aria-busy={!fresh}>
      <ul className="divide-y divide-line border-y border-line">
        {cart.map((line) => {
          const p = byKey.get(line.key);
          return p ? <CartRow key={line.key} line={p} qty={line.qty} /> : null;
        })}
      </ul>

      <div className="mt-6 rounded-[14px] bg-offwhite p-4">
        <div className="flex items-center justify-between text-lg font-bold">
          <span>Subtotal</span>
          <span>{formatNaira(priced.cart.subtotalKobo)}</span>
        </div>
        <p className="mt-1 text-sm text-muted">Delivery fee is added at checkout.</p>
        {priced.cart.hasProblems && (
          <p role="alert" className="mt-3 text-sm font-semibold text-brand-dark">
            Some items can&apos;t be ordered right now. They are not in the subtotal. Please remove them to check out.
          </p>
        )}
        {/* Checkout (details, delivery, Paystack) is the next slice. */}
        <button
          type="button"
          disabled
          className="mt-4 flex h-[54px] w-full cursor-not-allowed items-center justify-center rounded-full bg-[#bdb3b7] text-[17px] font-bold text-white"
        >
          Checkout coming soon
        </button>
      </div>

      <Link href="/menu" className="mt-5 inline-block font-semibold text-brand-dark hover:underline">
        &larr; Keep shopping
      </Link>
    </div>
  );
}

function CartRow({ line, qty }: { line: PricedLine; qty: number }) {
  const image = line.category ? productImage(line) : null;
  const title = `${line.name} ${line.label}`.trim();

  return (
    <li className="flex gap-3 py-4">
      <div className="relative size-[72px] flex-none overflow-hidden rounded-xl bg-offwhite">
        {image && <Image src={image} alt="" fill sizes="72px" className="object-contain" />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {line.slug ? (
              <Link href={`/menu/${line.slug}`} className="font-semibold hover:text-brand-dark">
                {title}
              </Link>
            ) : (
              <span className="font-semibold">{title}</span>
            )}
            {!line.problem && (
              <p className="text-sm text-muted">{formatNaira(line.itemPriceKobo)} each</p>
            )}
          </div>
          <span className={`whitespace-nowrap font-bold ${line.problem ? "text-muted line-through" : ""}`}>
            {formatNaira(line.lineTotalKobo)}
          </span>
        </div>

        {line.toppings.length > 0 && (
          <ul className="mt-1 text-sm text-muted">
            {line.toppings.map((t) => (
              <li key={t.id}>
                + {t.count} {t.name} ({formatNaira(t.unitPriceKobo * t.count)})
              </li>
            ))}
          </ul>
        )}
        {line.note && <p className="mt-1 break-words text-sm italic text-muted">Note: {line.note}</p>}
        {line.problem && (
          <p role="alert" className="mt-1 text-sm font-semibold text-brand-dark">
            {line.problem}
          </p>
        )}

        <div className="mt-2.5 flex items-center justify-between">
          <div className="inline-flex items-center rounded-full border border-line">
            <Step label={`One less ${title}`} onClick={() => changeLineQty(line.key, -1)}>
              −
            </Step>
            <b className="min-w-[28px] text-center" aria-live="polite">
              {qty}
            </b>
            <Step label={`One more ${title}`} disabled={qty >= MAX_QTY || !!line.problem} onClick={() => changeLineQty(line.key, 1)}>
              +
            </Step>
          </div>
          <button
            type="button"
            onClick={() => removeLine(line.key)}
            className="text-sm font-semibold text-muted underline hover:text-brand-dark"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}

function Step({
  label,
  onClick,
  disabled = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="size-[38px] rounded-full text-xl hover:bg-offwhite disabled:cursor-not-allowed disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function CartSkeleton() {
  return (
    <div className="space-y-4 pt-4" aria-label="Loading your cart">
      {[0, 1].map((i) => (
        <div key={i} className="flex gap-3">
          <div className="size-[72px] animate-pulse rounded-xl bg-offwhite" />
          <div className="flex-1 space-y-2">
            <div className="h-5 w-1/2 animate-pulse rounded bg-offwhite" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-offwhite" />
          </div>
        </div>
      ))}
    </div>
  );
}
