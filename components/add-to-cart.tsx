"use client";

import { useId, useState } from "react";
import { MAX_NOTE, MAX_QTY, MAX_TOPPING } from "@/lib/cart-store";
import type { Topping } from "@/lib/menu";
import { formatNaira } from "@/lib/money";
import { showCartMessage } from "@/lib/cart-toast";
import { addLine } from "@/lib/use-cart";

/**
 * Quantity, toppings (parfait only), kitchen note and "Add to cart".
 *
 * - Toppings are PER ITEM: "2 × Parfait with 1 almonds" means each of the two
 *   parfaits gets almonds, so the price is (size + toppings) × quantity.
 * - The total on the button is for display only. The cart stores just ids,
 *   counts and the note; the server reprices everything (lib/pricing.ts).
 * - Desktop: the button sits under the form. Phones (768px and below): the same
 *   button sits in a bar fixed to the bottom of the screen, within thumb reach.
 * - inSheet: used in the phone slide-up (product-sheet.tsx), where the bar
 *   sticks to the bottom of the sheet. onAdded lets the sheet close itself.
 */
export function AddToCart({
  variantId,
  name,
  fullName,
  priceKobo,
  soldOut,
  toppings,
  inSheet = false,
  onAdded,
  children,
}: {
  variantId: string;
  name: string; // "Parfait"
  fullName: string; // "Parfait 330 ml"
  priceKobo: number;
  soldOut: boolean;
  toppings: Topping[]; // empty = this product takes no toppings
  inSheet?: boolean;
  onAdded?: () => void;
  children?: React.ReactNode; // shown above the sheet's bar
}) {
  const [qty, setQty] = useState(1);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const noteId = useId();

  if (soldOut) {
    return (
      <>
        <button
          type="button"
          disabled
          className="mt-[22px] flex h-[54px] w-full cursor-not-allowed items-center justify-center rounded-full bg-[#bdb3b7] text-[17px] font-bold text-white"
        >
          Sold out
        </button>
        {children}
      </>
    );
  }

  const toppingsKobo = toppings.reduce((s, t) => s + t.priceKobo * (chosen[t.id] ?? 0), 0);
  const totalKobo = (priceKobo + toppingsKobo) * qty;

  function setTopping(id: string, delta: number) {
    setChosen((c) => {
      const n = Math.max(0, Math.min(MAX_TOPPING, (c[id] ?? 0) + delta));
      const next = { ...c };
      if (n === 0) delete next[id];
      else next[id] = n;
      return next;
    });
  }

  function add() {
    if (!addLine(variantId, qty, chosen, note)) {
      setMessage("Your cart is full. Please check out or remove something first.");
      return;
    }
    const extras = toppings.filter((t) => chosen[t.id]).map((t) => `${chosen[t.id]} ${t.name}`);
    setMessage("");
    showCartMessage(`Added ${qty} × ${fullName}${extras.length ? ` with ${extras.join(", ")}` : ""}`);
    // Start fresh so the next tap doesn't silently repeat the same toppings.
    setQty(1);
    setChosen({});
    setNote("");
    onAdded?.();
  }

  const button = (className: string) => (
    <button
      type="button"
      onClick={add}
      className={`h-[54px] w-full items-center justify-between rounded-full bg-brand px-[22px] text-[17px] font-bold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${className}`}
    >
      <span>Add to cart</span>
      <span>{formatNaira(totalKobo)}</span>
    </button>
  );

  return (
    <>
      <h2 className="mb-2.5 mt-[26px] text-[15px] font-bold">Quantity</h2>
      <div className="inline-flex items-center rounded-full border border-line">
        <RoundButton label="One less" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))} size="lg">
          −
        </RoundButton>
        <b className="min-w-[34px] text-center text-[17px]" aria-live="polite">
          {qty}
        </b>
        <RoundButton label="One more" disabled={qty >= MAX_QTY} onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))} size="lg">
          +
        </RoundButton>
      </div>

      {toppings.length > 0 && (
        <>
          <h2 className="mb-2.5 mt-[26px] text-[15px] font-bold">
            Add to your {name}{" "}
            <small className="font-normal text-muted">
              Optional, up to {MAX_TOPPING} of each, added to every {name.toLowerCase()}
            </small>
          </h2>
          {/* One per row on phones: with two columns, a picked topping's − + buttons
              squeeze its name and price down to "Al…". */}
          <div className="grid gap-2.5 min-[481px]:grid-cols-2">
            {toppings.map((t) => (
              <ToppingPill key={t.id} topping={t} count={chosen[t.id] ?? 0} onChange={(d) => setTopping(t.id, d)} />
            ))}
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-semibold">What&apos;s in each topping</summary>
            <ul className="ml-[18px] mt-2 list-disc leading-[1.7] text-muted">
              {toppings.map((t) => (
                <li key={t.id}>
                  <b className="text-ink">{t.name}:</b> {t.description ?? "Ask us on WhatsApp."}
                  {t.portion && ` (${t.portion})`}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}

      <label htmlFor={noteId} className="mb-2.5 mt-[26px] block text-[15px] font-bold">
        Note for the kitchen <small className="font-normal text-muted">Optional</small>
      </label>
      <textarea
        id={noteId}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={MAX_NOTE}
        placeholder="For example: no nuts please"
        // 16px text stops iPhones zooming in when the box is tapped.
        className="h-[76px] w-full resize-y rounded-xl border border-line p-3 text-base focus:outline-2 focus:outline-offset-2 focus:outline-brand"
      />
      {note.length > MAX_NOTE - 40 && (
        <p className="mt-1 text-right text-xs text-muted">
          {note.length}/{MAX_NOTE}
        </p>
      )}

      {button("mt-[22px] hidden min-[769px]:flex")}
      <p className="mt-2 min-h-5 text-sm text-brand-dark" aria-live="polite">
        {message}
      </p>
      {children}

      {/* Phones: fixed bar. z-[5] keeps it under the mobile menu's dimmed backdrop (z-10). */}
      <div
        className={`${
          inSheet ? "sticky -mx-4 px-4" : "fixed inset-x-0 px-3"
        } bottom-0 z-[5] border-t border-line bg-white pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5 min-[769px]:hidden`}
      >
        {button("flex")}
      </div>
    </>
  );
}

/** Display-only dot colours. Unknown toppings get a neutral cream. */
const DOT: Record<string, string> = {
  almonds: "#e9c9a8",
  apple: "#d9ecb5",
  blueberries: "#c3c9ea",
  cashews: "#f1dfb8",
  "coconut flakes": "#f3e9dc",
  granola: "#ecd3a6",
  grapes: "#d7b8cf",
  strawberries: "#f7b9b9",
};

function ToppingPill({
  topping: t,
  count,
  onChange,
}: {
  topping: Topping;
  count: number;
  onChange: (delta: number) => void;
}) {
  const base =
    "flex min-w-0 items-center gap-2.5 rounded-full border-[1.5px] py-2 pl-2 pr-3 text-left";
  const dotStyle = { background: DOT[t.name.toLowerCase()] ?? "#f3e9dc" };
  const portion = t.portion ? ` · ${t.portion}` : "";
  const text = (sub: string) => (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-semibold leading-tight">{t.name}</span>
      <span className="block truncate text-[13px] text-muted">{sub}</span>
    </span>
  );

  if (!t.isAvailable) {
    return (
      <button type="button" disabled className={`${base} cursor-not-allowed border-dashed border-line opacity-50`}>
        <Dot style={dotStyle}>{t.name.charAt(0)}</Dot>
        {text("Out today")}
      </button>
    );
  }

  if (count === 0) {
    return (
      <button
        type="button"
        onClick={() => onChange(1)}
        aria-label={`Add ${t.name}, ${formatNaira(t.priceKobo)}`}
        className={`${base} border-line bg-white hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`}
      >
        <Dot style={dotStyle}>{t.name.charAt(0)}</Dot>
        {text(`+${formatNaira(t.priceKobo)}${portion}`)}
      </button>
    );
  }

  const max = count >= MAX_TOPPING;
  return (
    <div className={`${base} border-brand bg-[#fff1f8]`}>
      <Dot className="bg-brand text-white">{count}</Dot>
      {text(`+${formatNaira(t.priceKobo * count)}${max ? " · max" : portion}`)}
      <span className="flex flex-none gap-1">
        <RoundButton label={`One less ${t.name}`} disabled={false} onClick={() => onChange(-1)} size="sm">
          −
        </RoundButton>
        <RoundButton label={`One more ${t.name}`} disabled={max} onClick={() => onChange(1)} size="sm">
          +
        </RoundButton>
      </span>
    </div>
  );
}

function Dot({ children, style, className = "text-black/55" }: { children: React.ReactNode; style?: React.CSSProperties; className?: string }) {
  return (
    <span
      aria-hidden
      style={style}
      className={`flex size-[38px] flex-none items-center justify-center rounded-full text-[15px] font-bold ${className}`}
    >
      {children}
    </span>
  );
}

function RoundButton({
  label,
  disabled,
  onClick,
  size,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  size: "sm" | "lg";
  children: React.ReactNode;
}) {
  const sizing =
    size === "lg"
      ? "size-[46px] text-[22px] hover:bg-offwhite"
      : "size-[30px] border border-line bg-white text-lg leading-none hover:border-brand";
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-full disabled:cursor-not-allowed disabled:opacity-35 ${sizing}`}
    >
      {children}
    </button>
  );
}
