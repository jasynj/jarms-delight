import Image from "next/image";
import type { Product } from "@/lib/menu";
import { formatNaira } from "@/lib/money";
import { productImage } from "@/lib/product-images";

export function ProductCard({ product }: { product: Product }) {
  // Sizes arrive sorted by sort_order. The first one in stock is the "default"
  // size we advertise on the card.
  const firstInStock = product.variants.find((v) => v.is_available);
  const soldOut = !firstInStock;
  const shown = firstInStock ?? product.variants[0];
  const otherSizes = product.variants.length - 1;
  const image = productImage(product);

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-[0_10px_24px_rgba(94,26,65,0.22)] ${
        soldOut ? "opacity-60 grayscale" : ""
      }`}
    >
      <div className="relative flex h-36 items-center justify-center bg-offwhite sm:h-52">
        {image ? (
          <Image
            src={image}
            alt={product.name}
            fill
            sizes="(min-width: 640px) 260px, 50vw"
            className="object-contain"
          />
        ) : (
          <span className="text-4xl font-extrabold text-flamingo" aria-hidden>
            {product.name.charAt(0)}
          </span>
        )}
        {soldOut && (
          <span className="absolute left-2 top-2 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">
            Sold out
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col bg-gradient-to-br from-plum-light to-plum-deep p-3 text-white">
        <h3 className="text-[15px] font-bold sm:text-base">{product.name}</h3>
        <p className="mb-2 mt-1 text-[13px] text-pink-100">
          {shown.label}
          {otherSizes > 0 &&
            ` · +${otherSizes} more size${otherSizes > 1 ? "s" : ""}`}
        </p>
        <p className="mt-auto text-[15px] font-bold">
          {soldOut ? "Sold out" : formatNaira(shown.price_kobo)}
        </p>
      </div>
    </article>
  );
}
