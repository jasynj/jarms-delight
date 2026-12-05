"use client";

import { useState } from "react";
import type { Listing } from "@/lib/menu";
import { CATEGORY_TABS } from "@/lib/menu-config";
import { ProductCard } from "@/components/product-card";

/**
 * Category tabs + "Best sellers" + the menu grid.
 *
 * The server sends the full, already-ordered list once (18 small items), and
 * switching tabs just filters it in the browser: instant, no extra data used.
 */
export function MenuBrowser({ listings }: { listings: Listing[] }) {
  const [tab, setTab] = useState("all");

  // Only show tabs for categories that have something on the menu.
  const tabs = [
    { id: "all", label: "All" },
    ...CATEGORY_TABS.filter((t) => listings.some((l) => l.category === t.id)),
  ];

  const isAll = tab === "all";
  // Best sellers box: All tab only, in-stock only.
  const bestSellers = listings.filter((l) => l.isBestSeller && l.isAvailable);
  const showBest = isAll && bestSellers.length > 0;
  // On All, best sellers aren't repeated in the full menu below them.
  const shown = isAll
    ? listings.filter((l) => !(l.isBestSeller && l.isAvailable))
    : listings.filter((l) => l.category === tab);

  return (
    <>
      {/*
        Tabs stay on one line and scroll sideways when they don't fit.
        The auto margins on the first/last tab center them when they do fit.
      */}
      <div
        role="tablist"
        aria-label="Menu categories"
        className="flex flex-nowrap gap-2 overflow-x-auto pb-1.5 pt-[18px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>:first-child]:ml-auto [&>:last-child]:mr-auto"
      >
        {tabs.map((t) => {
          const on = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.id)}
              className={`flex-none whitespace-nowrap rounded-full border px-4 py-[7px] text-sm ${
                on
                  ? "border-brand bg-brand font-semibold text-white"
                  : "border-line bg-white text-ink hover:border-brand"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {showBest && (
        <section className="mt-[18px] rounded-[14px] border border-[#f7dcea] bg-[#fff7fb] px-2.5 pb-3 pt-0.5 min-[481px]:rounded-[18px] min-[481px]:px-4 min-[481px]:pb-[18px] min-[481px]:pt-1">
          <SectionHead
            title="Best sellers"
            subtitle="The most commonly ordered items and dishes from this store"
          />
          <Grid>
            {bestSellers.map((l) => (
              <ProductCard key={l.variantId} listing={l} showBestSellerTag={false} />
            ))}
          </Grid>
        </section>
      )}

      {isAll && <SectionHead title="Full menu" />}

      <div className="pb-10">
        <Grid>
          {shown.length > 0 ? (
            shown.map((l) => (
              <ProductCard
                key={l.variantId}
                listing={l}
                // Outside the Best sellers box, mark best sellers with a tag.
                showBestSellerTag={!isAll && l.isBestSeller}
              />
            ))
          ) : (
            <p className="col-span-full py-6 text-muted">
              Nothing here right now. Please check back soon.
            </p>
          )}
        </Grid>
      </div>
    </>
  );
}

function SectionHead({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mt-[22px]">
      <h2 className="text-lg font-bold min-[481px]:text-xl">{title}</h2>
      {subtitle && <p className="mt-0.5 text-[13px] text-muted min-[481px]:text-sm">{subtitle}</p>}
    </div>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-3.5 min-[481px]:gap-3.5 min-[721px]:grid-cols-3 min-[1001px]:grid-cols-4">
      {children}
    </div>
  );
}
