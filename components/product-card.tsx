"use client";

import Image from "next/image";
import Link from "next/link";
import { isPhone, useProductSheet } from "@/components/product-sheet";
import { changePlainQtyWithMessage } from "@/lib/cart-toast";
import type { Listing } from "@/lib/menu";
import { formatNaira } from "@/lib/money";
import { productImage, productImageFit } from "@/lib/product-images";
import { usePlainQty } from "@/lib/use-cart";

/**
 * One card = one product + size.
 * - Tapping the card opens that listing's product page. On phones it slides
 *   up over the menu instead (product-sheet.tsx).
 * - "+" adds the plain version (no toppings, no note) to the cart and turns
 *   into a − qty + stepper. Toppings and notes are added on the product page.
 *
 * Why the link is "stretched" instead of wrapping the whole card in <a>:
 * HTML doesn't allow a <button> inside an <a>. So the link sits on the name,
 * and its ::after box (after:absolute after:inset-0) stretches over the whole
 * card. The cart buttons sit above it (relative z-10), so they get their own
 * clicks without opening the page.
 */
export function ProductCard({
  listing,
  showBestSellerTag,
}: {
  listing: Listing;
  showBestSellerTag: boolean;
}) {
  const openSheet = useProductSheet();
  const qty = usePlainQty(listing.variantId);
  const soldOut = !listing.isAvailable;
  const image = productImage(listing);
  const fullName = `${listing.name} ${listing.label}`;

  return (
    <article
      className={`group relative isolate flex flex-col overflow-hidden rounded-[14px] bg-white transition-[box-shadow,scale] duration-200 has-[h3_a:active]:scale-[0.97] motion-reduce:transition-none hover:shadow-[0_10px_24px_rgba(94,26,65,0.22)] ${
        soldOut ? "opacity-60 grayscale" : ""
      }`}
    >
      <div className="relative flex h-[150px] items-center justify-center overflow-hidden bg-offwhite min-[481px]:h-[210px]">
        {image ? (
          <Image
            src={image}
            alt={listing.name}
            fill
            sizes="(min-width: 1001px) 260px, (min-width: 721px) 33vw, 50vw"
            className={`${productImageFit(image)} transition-transform duration-350 ease-out group-hover:scale-112 motion-reduce:transition-none`}
          />
        ) : (
          <span className="text-[13px] text-muted">Photo coming soon</span>
        )}
        {soldOut ? (
          <Tag className="bg-ink text-white">Sold out</Tag>
        ) : showBestSellerTag ? (
          <Tag className="bg-gold text-gold-ink">Best seller</Tag>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col bg-linear-[160deg] from-plum-light to-plum-deep px-2.5 pb-3 pt-2.5 text-white min-[481px]:px-3 min-[481px]:pb-3.5 min-[481px]:pt-3">
        <h3 className="mt-1 text-[15px] font-semibold min-[481px]:text-base">
          <Link
            href={`/menu/${listing.slug}`}
            onClick={(e) => {
              // Only a plain tap on a phone; "open in new tab" and laptops use the link.
              if (!openSheet || !isPhone() || e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              openSheet(listing);
            }}
            className="outline-none after:absolute after:inset-0 after:rounded-[14px] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand"
          >
            {listing.name}
          </Link>
        </h3>
        <p className="mb-2 mt-0.5 text-[13px] text-pink-100 min-[481px]:mb-3">{listing.label}</p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5">
          <span className="whitespace-nowrap text-[15px] font-bold min-[481px]:text-base">
            {soldOut ? "Sold out" : formatNaira(listing.priceKobo)}
          </span>

          {!soldOut &&
            (qty === 0 ? (
              <button
                type="button"
                onClick={() => changePlainQtyWithMessage(listing.variantId, 1, fullName)}
                aria-label={`Add ${fullName} to cart`}
                className="relative z-10 flex size-[34px] items-center justify-center rounded-full bg-white pb-0.5 text-[22px] leading-none text-black hover:bg-flamingo min-[481px]:size-9"
              >
                +
              </button>
            ) : (
              <div className="relative z-10 flex items-center gap-0.5 rounded-full bg-white p-0.5 text-ink">
                <StepButton label={`Remove one ${fullName}`} onClick={() => changePlainQtyWithMessage(listing.variantId, -1, fullName)}>
                  −
                </StepButton>
                <b className="min-w-[18px] text-center text-[15px]" aria-live="polite">
                  {qty}
                </b>
                <StepButton label={`Add one more ${fullName}`} onClick={() => changePlainQtyWithMessage(listing.variantId, 1, fullName)}>
                  +
                </StepButton>
              </div>
            ))}
        </div>
      </div>
    </article>
  );
}

function Tag({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={`absolute left-2 top-2 rounded-full px-2 py-[3px] text-[11px] font-semibold min-[481px]:left-2.5 min-[481px]:top-2.5 min-[481px]:px-2.5 min-[481px]:py-1 min-[481px]:text-xs ${className}`}
    >
      {children}
    </span>
  );
}

function StepButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="size-7 rounded-full text-lg leading-none hover:bg-flamingo min-[481px]:size-8 min-[481px]:text-xl"
    >
      {children}
    </button>
  );
}
