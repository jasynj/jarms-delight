import Image from "next/image";
import Link from "next/link";
import type { Listing } from "@/lib/menu";
import { formatNaira } from "@/lib/money";
import { productImage, productImageFit } from "@/lib/product-images";

/**
 * "Other sizes" on the product page: small cards that LINK to each size's own
 * page (decided 2026-12-05), instead of switching the size in place. Every size
 * is its own listing with its own URL, so it can be shared and bookmarked.
 *
 * A server component: no JavaScript is sent for it, which keeps the page light
 * on phones.
 */
export function OtherSizes({ listings }: { listings: Listing[] }) {
  return (
    <section className="pb-14 pt-10">
      <h2 className="mb-4 text-[22px] font-bold">Other sizes</h2>
      <div className="grid grid-cols-2 gap-3.5 min-[481px]:grid-cols-3 min-[769px]:grid-cols-4 min-[1001px]:grid-cols-6 min-[1001px]:gap-[18px]">
        {listings.map((l) => {
          const image = productImage(l);
          const soldOut = !l.isAvailable;
          return (
            <Link
              key={l.variantId}
              href={`/menu/${l.slug}`}
              className={`group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand ${
                soldOut ? "opacity-55 grayscale" : ""
              }`}
            >
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-offwhite">
                {image && (
                  <Image
                    src={image}
                    alt=""
                    fill
                    sizes="(min-width: 1001px) 170px, (min-width: 769px) 25vw, (min-width: 481px) 33vw, 50vw"
                    className={`${productImageFit(image)} transition-transform duration-350 ease-out group-hover:scale-112 motion-reduce:transition-none`}
                  />
                )}
              </div>
              <p className="mt-2.5 font-bold">{l.label}</p>
              <p className="text-[15px] text-muted">{soldOut ? "Sold out" : formatNaira(l.priceKobo)}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
