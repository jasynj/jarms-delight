"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Accordion } from "@/components/accordion";
import { AddToCart } from "@/components/add-to-cart";
import type { Listing, Topping } from "@/lib/menu";
import { formatNaira } from "@/lib/money";
import { productImage, productImageFit } from "@/lib/product-images";
import { productInfo } from "@/lib/product-info";

/**
 * PHONES ONLY: tapping a product slides it up over the menu, so people keep
 * their place. Laptops still open the full product page.
 *
 * How it stays a normal web page underneath:
 * - The card is still a real link, so opening in a new tab, sharing and Google
 *   all work. ProductCard asks for the sheet only on a plain tap on a phone.
 * - Opening it puts the product's own address in the address bar. Refresh or
 *   share it and you get the full page; the phone's Back button closes it.
 * - "Open" means "the address bar shows this product", so the two can't disagree.
 */
const SheetContext = createContext<((listing: Listing) => void) | null>(null);

/** null when the card isn't inside a ProductSheetProvider: just follow the link. */
export const useProductSheet = () => useContext(SheetContext);

export const isPhone = () => window.matchMedia("(max-width: 768px)").matches;

export function ProductSheetProvider({ toppings, children }: { toppings: Topping[]; children: React.ReactNode }) {
  const [listing, setListing] = useState<Listing | null>(null);
  const path = usePathname();
  const open = listing !== null && path === `/menu/${listing.slug}`;

  const show = useCallback((l: Listing) => {
    setListing(l);
    window.history.pushState(null, "", `/menu/${l.slug}`);
  }, []);

  return (
    <SheetContext value={show}>
      {children}
      {/* listing stays set after closing, so the sheet isn't empty while it slides away. */}
      {listing && <ProductSheet key={listing.variantId} listing={listing} toppings={toppings} open={open} />}
    </SheetContext>
  );
}

const close = () => window.history.back();

function ProductSheet({ listing, toppings, open }: { listing: Listing; toppings: Topping[]; open: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dragFrom = useRef<number | null>(null);
  const info = productInfo(listing.category);
  const image = productImage(listing);

  // A real <dialog>: the browser keeps focus inside it, blocks the page behind
  // it, and gives focus back to the card when it closes.
  useEffect(() => {
    const d = dialog.current;
    if (!open || !d) return;
    d.showModal();
    d.scrollTop = 0;
    return () => {
      d.style.translate = "";
      d.close();
    };
  }, [open]);

  function drag(e: React.PointerEvent) {
    if (dragFrom.current === null || !dialog.current) return;
    dialog.current.style.translate = `0 ${Math.max(0, e.clientY - dragFrom.current)}px`;
  }
  function drop(e: React.PointerEvent) {
    if (dragFrom.current === null || !dialog.current) return;
    const far = e.type === "pointerup" && e.clientY - dragFrom.current > 90;
    dragFrom.current = null;
    dialog.current.style.transitionDuration = "";
    if (far) close();
    else dialog.current.style.translate = "";
  }

  return (
    <dialog
      ref={dialog}
      aria-label={`${listing.name} ${listing.label}`}
      onCancel={(e) => {
        e.preventDefault(); // Escape: go back, so the address bar follows too
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()} // tap on the dimmed page
      className="product-sheet"
    >
      <div className="px-4">
        <div
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) return;
            dragFrom.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
            if (dialog.current) dialog.current.style.transitionDuration = "0s";
          }}
          onPointerMove={drag}
          onPointerUp={drop}
          onPointerCancel={drop}
          className="sticky top-0 z-10 -mx-4 flex touch-none items-center justify-center bg-white px-4 py-2"
        >
          <span aria-hidden className="h-1.5 w-11 rounded-full bg-line" />
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full"
          >
            <span className="grid size-8 place-items-center rounded-full bg-offwhite">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden className="size-[18px]">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </span>
          </button>
          <span aria-hidden className="h-8" />
        </div>

        <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-offwhite">
          {image && <Image src={image} alt="" fill sizes="100vw" className={productImageFit(image)} />}
        </div>
        <h2 className="mt-4 text-[26px] font-bold leading-tight">{listing.name}</h2>
        <p className="mt-1 text-[17px] text-muted">{listing.label}</p>
        <p className="mt-2.5 text-2xl font-extrabold">{listing.isAvailable ? formatNaira(listing.priceKobo) : "Sold out"}</p>
        <p className="mt-2.5 leading-relaxed text-muted">{info.description}</p>

        <AddToCart
          variantId={listing.variantId}
          name={listing.name}
          fullName={`${listing.name} ${listing.label}`}
          priceKobo={listing.priceKobo}
          soldOut={!listing.isAvailable}
          toppings={listing.allowsToppings ? toppings : []}
          inSheet
          onAdded={close}
        >
          <div className="my-5 border-t border-line">
            <Accordion title="Ingredients">{info.ingredients}</Accordion>
            <Accordion title="Storage and freshness">{info.storage}</Accordion>
            <Accordion title="Allergens">{info.allergens}</Accordion>
          </div>
        </AddToCart>
      </div>
    </dialog>
  );
}
