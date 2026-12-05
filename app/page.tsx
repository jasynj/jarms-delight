import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { ProductCard } from "@/components/product-card";
import { getMenu } from "@/lib/menu";

export default function MenuPage() {
  return (
    <>
      <SiteHeader />

      <section className="bg-[linear-gradient(90deg,var(--color-flamingo)_0%,#fff_50%,var(--color-flamingo)_100%)] px-4 py-12 text-center sm:py-16">
        <h1 className="mx-auto max-w-xl text-2xl font-bold leading-tight sm:text-4xl">
          Greek yogurt, parfaits and granola, made fresh in Lagos
        </h1>
        <p className="mt-3 text-sm text-muted sm:text-base">
          Delivery across Lagos, or pick up in Gbagada.
        </p>
      </section>

      <main id="menu" className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-4">
        <h2 className="mb-4 text-xl font-bold">Menu</h2>
        {/*
          The menu is cached, so this usually renders instantly. Suspense gives
          a placeholder for the rare moment the cache is being refilled.
        */}
        <Suspense fallback={<MenuSkeleton />}>
          <MenuGrid />
        </Suspense>
      </main>
    </>
  );
}

async function MenuGrid() {
  const products = await getMenu();

  if (products.length === 0) {
    return (
      <p className="text-muted">
        Nothing on the menu right now. Please check back soon.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

function MenuSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-60 animate-pulse rounded-2xl bg-offwhite sm:h-80" />
      ))}
    </div>
  );
}
