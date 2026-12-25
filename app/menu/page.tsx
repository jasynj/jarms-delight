import type { Metadata } from "next";
import { Suspense } from "react";
import { MenuBrowser } from "@/components/menu-browser";
import { PageFade } from "@/components/page-fade";
import { ProductSheetProvider } from "@/components/product-sheet";
import { getMenu, getToppings } from "@/lib/menu";
import { CATEGORY_TABS } from "@/lib/menu-config";

export const metadata: Metadata = {
  title: "Menu | Jarms Delight",
  description:
    "Greek yogurt, parfaits, granola and bread from Jarms Delight. Delivery across Lagos, or pickup in Gbagada and Ikeja.",
};

export default function MenuPage() {
  return (
    <PageFade>
      <main id="menu" className="flex-1">
        {/* Links like /menu#granola open that tab. Next.js only moves the page if
            it finds an element with that id; without one it keeps the old scroll
            position, which on this shorter page is the footer. */}
        {CATEGORY_TABS.map((t) => (
          <span key={t.id} id={t.id} aria-hidden="true" className="absolute top-0" />
        ))}
        <section className="px-3 pb-6 pt-section text-center min-[481px]:px-4">
          <h1 className="text-[28px] font-bold leading-tight after:mx-auto after:mt-2 after:block after:h-1 after:w-12 after:rounded after:bg-brand min-[481px]:text-[34px]">
            Our menu
          </h1>
        </section>

        <div className="mx-auto w-full max-w-[1100px] px-3 pb-section min-[481px]:px-4">
          {/* The menu is cached, so this is usually instant. The skeleton covers
              the rare moment the cache is being refilled. */}
          <Suspense fallback={<MenuSkeleton />}>
            <Menu />
          </Suspense>
        </div>
      </main>
    </PageFade>
  );
}

async function Menu() {
  const [listings, toppings] = await Promise.all([getMenu(), getToppings()]);
  if (listings.length === 0) {
    return <p className="py-10 text-center text-muted">Nothing on the menu right now. Please check back soon.</p>;
  }
  return (
    <ProductSheetProvider toppings={toppings}>
      <MenuBrowser listings={listings} />
    </ProductSheetProvider>
  );
}

function MenuSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-16 min-[481px]:gap-3.5 min-[721px]:grid-cols-3 min-[1001px]:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-60 animate-pulse rounded-[14px] bg-offwhite min-[481px]:h-80" />
      ))}
    </div>
  );
}
