import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddToCart } from "@/components/add-to-cart";
import { OtherSizes } from "@/components/other-sizes";
import { getListing, getMenu, getToppings } from "@/lib/menu";
import { CATEGORY_TABS } from "@/lib/menu-config";
import { formatNaira } from "@/lib/money";
import { productImage, productImageFit } from "@/lib/product-images";
import { productInfo } from "@/lib/product-info";

/**
 * Product page: one page per listing (product + size), e.g. /menu/parfait-330-ml.
 *
 * Rendering (Next 16 + cacheComponents, see node_modules/next/dist/docs/01-app/
 * 02-guides/incremental-static-regeneration-cache-components.md):
 * - generateStaticParams pre-builds a page for every listing at build time.
 * - A size added later still works: its first visitor gets the page shell
 *   instantly, the details stream in, and the result is cached for everyone
 *   after that.
 * - params is only awaited INSIDE <Suspense> (in ProductDetails), which is
 *   what lets that shell render without knowing the slug.
 */
export async function generateStaticParams() {
  const menu = await getMenu();
  return menu.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/menu/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = await getListing(slug);
  if (!found) return { title: "Not found | Jarms Delight" };
  const { listing } = found;
  return {
    title: `${listing.name} ${listing.label} | Jarms Delight`,
    description: productInfo(listing.category).description,
  };
}

export default function ProductPage({ params }: PageProps<"/menu/[slug]">) {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[1100px] px-3 pb-section min-[481px]:px-4">
        <Suspense fallback={<ProductSkeleton />}>
          <ProductDetails params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function ProductDetails({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [found, allToppings] = await Promise.all([getListing(slug), getToppings()]);
  if (!found) notFound();

  const { listing, otherSizes } = found;
  const toppings = listing.allowsToppings ? allToppings : [];
  const info = productInfo(listing.category);
  const image = productImage(listing);
  const soldOut = !listing.isAvailable;
  const fullName = `${listing.name} ${listing.label}`;
  const category = CATEGORY_TABS.find((t) => t.id === listing.category)?.label;

  return (
    <>
      <p className="pb-1 pt-[18px] text-sm text-muted">
        <Link href="/menu" className="hover:text-brand-dark">
          &larr; Menu
        </Link>
        {category && <> / {category}</>}
      </p>

      <section className="grid items-start gap-5 pt-3 min-[769px]:grid-cols-2 min-[769px]:gap-12">
        {/* Photo: scrolls away with the page (not sticky), decided 2026-12-05. */}
        <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[20px] bg-offwhite min-[769px]:aspect-square">
          {image && (
            <Image
              src={image}
              alt={fullName}
              fill
              priority
              sizes="(min-width: 1101px) 526px, (min-width: 769px) 48vw, 100vw"
              className={productImageFit(image)}
            />
          )}
          {soldOut && (
            <span className="absolute left-3.5 top-3.5 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">
              Sold out
            </span>
          )}
        </div>

        <div>
          <h1 className="text-[28px] font-bold leading-tight min-[769px]:text-[34px]">{listing.name}</h1>
          <p className="mt-1.5 text-[17px] text-muted">{listing.label}</p>
          <p className="mt-3.5 text-2xl font-extrabold min-[769px]:text-[28px]">
            {soldOut ? "Sold out" : formatNaira(listing.priceKobo)}
          </p>
          <p className="mt-3 max-w-[60ch] leading-relaxed text-muted">{info.description}</p>

          <AddToCart
            variantId={listing.variantId}
            name={listing.name}
            fullName={fullName}
            priceKobo={listing.priceKobo}
            soldOut={soldOut}
            toppings={toppings}
          />

          <div className="mt-[26px] border-t border-line">
            <Accordion title="Ingredients">{info.ingredients}</Accordion>
            <Accordion title="Storage and freshness">{info.storage}</Accordion>
            <Accordion title="Allergens">{info.allergens}</Accordion>
          </div>

          <p className="mt-[22px] rounded-[14px] bg-linear-[160deg] from-plum-light to-plum-deep px-4 py-3.5 text-sm leading-normal text-[#f2d3e4]">
            <b className="text-white">{info.care.lead}</b> {info.care.text}
          </p>
        </div>
      </section>

      {otherSizes.length > 0 && <OtherSizes listings={otherSizes} />}

      {/* Phones: room so the fixed "Add to cart" bar never covers the footer. */}
      {!soldOut && <div aria-hidden className="h-[78px] min-[769px]:hidden" />}
    </>
  );
}

/**
 * <details>/<summary> is the browser's built-in accordion: it opens and closes
 * with no JavaScript, works with the keyboard, and screen readers understand it.
 */
function Accordion({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-xl font-normal group-open:hidden">
          +
        </span>
        <span aria-hidden className="hidden text-xl font-normal group-open:inline">
          −
        </span>
      </summary>
      <p className="pb-4 leading-relaxed text-muted">{children}</p>
    </details>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid gap-5 pt-12 min-[769px]:grid-cols-2 min-[769px]:gap-12">
      <div className="aspect-[4/3] animate-pulse rounded-[20px] bg-offwhite min-[769px]:aspect-square" />
      <div className="space-y-4">
        <div className="h-9 w-2/3 animate-pulse rounded bg-offwhite" />
        <div className="h-6 w-1/3 animate-pulse rounded bg-offwhite" />
        <div className="h-24 animate-pulse rounded bg-offwhite" />
      </div>
    </div>
  );
}
