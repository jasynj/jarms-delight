import type { Metadata } from "next";
import { Suspense } from "react";
import { MenuBrowser } from "@/components/menu-browser";
import { ClosedBanner } from "@/components/closed-banner";
import { getMenu } from "@/lib/menu";
import { CATEGORY_TABS } from "@/lib/menu-config";
import { getStoreHours } from "@/lib/store-data";

export const metadata: Metadata = {
  title: "Menu | Jarms Delight",
  description:
    "Greek yogurt, parfaits, granola and bread from Jarms Delight. Delivery across Lagos, or pickup in Gbagada and Ikeja.",
};

export default function MenuPage() {
  return (
    <main id="menu" className="flex-1">
      {/* Links like /menu#granola open that tab. Next.js only moves the page if
          it finds an element with that id; without one it keeps the old scroll
          position, which on this shorter page is the footer. */}
      {CATEGORY_TABS.map((t) => (
        <span key={t.id} id={t.id} aria-hidden="true" className="absolute top-0" />
      ))}
      <section className="px-3 pb-1 pt-6 text-center min-[481px]:px-4 min-[481px]:pb-2 min-[481px]:pt-10">
        <h1 className="text-[28px] font-bold leading-tight after:mx-auto after:mt-3.5 after:block after:h-1 after:w-12 after:rounded after:bg-brand min-[481px]:text-[34px]">
          Our menu
        </h1>
        {/* Closed banner: hours are cached data, open/closed is worked out in the browser. */}
        <Suspense fallback={null}>
          <StoreStatus />
        </Suspense>
      </section>

      <div className="mx-auto w-full max-w-[1100px] px-3 min-[481px]:px-4">
        {/* The menu is cached, so this is usually instant. The skeleton covers
            the rare moment the cache is being refilled. */}
        <Suspense fallback={<MenuSkeleton />}>
          <Menu />
        </Suspense>
      </div>
    </main>
  );
}

async function Menu() {
  const listings = await getMenu();
  if (listings.length === 0) {
    return <p className="py-10 text-center text-muted">Nothing on the menu right now. Please check back soon.</p>;
  }
  return <MenuBrowser listings={listings} />;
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

async function StoreStatus() {
  return <ClosedBanner hours={await getStoreHours()} />;
}
