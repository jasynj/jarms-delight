"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Toast } from "@/components/toast";
import { MAX_QTY } from "@/lib/cart-store";
import { formatNaira } from "@/lib/money";
import type { PricedLine } from "@/lib/pricing";
import { productImage, productImageFit } from "@/lib/product-images";
import { changeLineQty, removeLine } from "@/lib/use-cart";
import { usePricedCart } from "@/lib/use-priced-cart";

/**
 * Shows the cart with prices from the server (see usePricedCart).
 *
 * If something can't be bought any more (sold out, hidden, price changed),
 * that line is greyed out and Checkout is blocked. We never change the cart
 * for the customer: they remove or change the item themselves (decided
 * 2026-12-12). Tapping the blocked button explains why, in a toast.
 */
export function CartView() {
  const { cart, mounted, priced, error, fresh } = usePricedCart();
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);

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

  if (error) {
    return (
      <p role="alert" className="mt-4 rounded-xl border border-brand-dark/30 bg-[#fff1f8] p-4 text-brand-dark">
        {error}
      </p>
    );
  }
  if (!priced) return <CartSkeleton />;

  const byKey = new Map(priced.lines.map((l) => [l.key, l]));
  const blocked = priced.hasProblems || !fresh;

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
          <span>{formatNaira(priced.subtotalKobo)}</span>
        </div>
        <p className="mt-1 text-sm text-muted">Delivery fee is added at checkout.</p>
        {priced.hasProblems && (
          <p className="mt-3 text-sm font-semibold text-brand-dark">
            Some items are no longer available. Remove them to check out.
          </p>
        )}
        {blocked ? (
          <button
            type="button"
            aria-disabled
            onClick={() =>
              setToast(
                priced.hasProblems
                  ? "Some items in your cart are no longer available. Please remove them first."
                  : "Updating prices, one moment..."
              )
            }
            className="mt-4 flex h-[54px] w-full cursor-not-allowed items-center justify-center rounded-full bg-[#bdb3b7] text-[17px] font-bold text-white"
          >
            Checkout
          </button>
        ) : (
          <Link
            href="/checkout"
            className="mt-4 flex h-[54px] w-full items-center justify-center rounded-full bg-brand text-[17px] font-bold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Checkout
          </Link>
        )}
      </div>

      <Link href="/menu" className="mt-5 inline-block font-semibold text-brand-dark hover:underline">
        &larr; Keep shopping
      </Link>
      <Toast message={toast} onDone={hideToast} />
    </div>
  );
}

function CartRow({ line, qty }: { line: PricedLine; qty: number }) {
  const image = line.category ? productImage(line) : null;
  const title = `${line.name} ${line.label}`.trim();

  return (
    <li className={`flex gap-3 py-4 ${line.problem ? "opacity-60 grayscale" : ""}`}>
      <div className="relative size-[72px] flex-none overflow-hidden rounded-xl bg-offwhite">
        {image && <Image src={image} alt="" fill sizes="72px" className={productImageFit(image)} />}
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
