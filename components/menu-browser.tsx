"use client";

import { useDeferredValue, useEffect, useState, useSyncExternalStore } from "react";
import type { Listing } from "@/lib/menu";
import { CATEGORY_TABS } from "@/lib/menu-config";
import { ProductCard } from "@/components/product-card";

/**
 * Search box + category tabs + "Best sellers" + the menu grid.
 *
 * The server sends the full, already-ordered list once (18 small items), and
 * switching tabs just filters it in the browser: instant, no extra data used.
 */
export function MenuBrowser({ listings }: { listings: Listing[] }) {
  // The homepage category tiles link to /menu#parfait etc. The hash is read in
  // the browser (the menu page stays cached), and a tap on a tab wins after that.
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  const [picked, setTab] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // Typing stays smooth on slow phones: the grid re-filters just after the keystroke.
  const search = useDeferredValue(query.trim());
  const { marker, setMarker, stuck } = useStuck();

  // Only show tabs for categories that have something on the menu.
  const tabs = [
    { id: "all", label: "All" },
    ...CATEGORY_TABS.filter((t) => listings.some((l) => l.category === t.id)),
  ];

  if (search) {
    const results = listings.filter((l) => matches(l, search));
    return (
      <div className="flex flex-col gap-section">
        <SearchBox value={query} onChange={setQuery} />
        <section>
          <SectionHead title={`Results for "${search}"`} />
          {results.length > 0 ? (
            <Grid>
              {results.map((l) => (
                <ProductCard key={l.variantId} listing={l} showBestSellerTag={l.isBestSeller} />
              ))}
            </Grid>
          ) : (
            <div className="py-8 text-center">
              <p className="font-semibold">Nothing matches &ldquo;{search}&rdquo;.</p>
              <p className="mt-1 text-sm text-muted">Try &ldquo;parfait&rdquo;, &ldquo;granola&rdquo; or a size like &ldquo;1 L&rdquo;.</p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-4 rounded-full border border-brand px-5 py-2 text-sm font-semibold text-brand"
              >
                Show the full menu
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  const tab = picked ?? (tabs.some((t) => t.id === hash) ? hash : "all");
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
      <SearchBox value={query} onChange={setQuery} />

      {/* Zero-height marker: once it slides under the header, the tabs are stuck. */}
      <div ref={setMarker} aria-hidden className="scroll-mt-[62px] min-[769px]:scroll-mt-[78px]" />
      {/*
        Tabs stay on one line and scroll sideways when they don't fit.
        The auto margins on the first/last tab center them when they do fit.
        The row sticks under the header while you scroll the menu.
      */}
      <div
        role="tablist"
        aria-label="Menu categories"
        className={`sticky top-16 z-[6] -mx-3 mt-2 flex flex-nowrap scroll-px-3 gap-2 overflow-x-auto border-b bg-white px-3 py-2 transition-[border-color,box-shadow] duration-200 min-[481px]:-mx-4 min-[481px]:px-4 min-[769px]:top-20 ${
          stuck ? "border-line shadow-[0_8px_16px_rgba(43,32,36,0.06)]" : "border-transparent"
        } [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>:first-child]:ml-auto [&>:last-child]:mr-auto`}
      >
        {tabs.map((t) => {
          const on = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setTab(t.id);
                // Scrolled down: show the new list from its start, not halfway through.
                if (stuck) marker?.scrollIntoView();
              }}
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

      {/* The tabs have 8px under them, so take that off the usual section gap. */}
      <div className="flex flex-col gap-section pt-[calc(var(--spacing-section)-8px)]">
        {showBest && (
          <section className="rounded-[14px] border border-[#f7dcea] bg-[#fff7fb] px-2.5 py-4 min-[481px]:rounded-[18px] min-[481px]:p-5">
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

        <section>
          {isAll && <SectionHead title="Full menu" />}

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
        </section>
      </div>
    </>
  );
}

/** Tells whether the tabs are stuck under the header (their marker has scrolled past it). */
function useStuck() {
  // State, not a ref: searching removes the tabs and brings back a new marker.
  const [marker, setMarker] = useState<HTMLDivElement | null>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!marker) return;
    const headerHeight = window.matchMedia("(min-width: 769px)").matches ? 81 : 65;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < headerHeight), {
      rootMargin: `-${headerHeight}px 0px 0px 0px`,
    });
    io.observe(marker);
    return () => io.disconnect();
  }, [marker]);
  return { marker, setMarker, stuck: stuck && marker !== null };
}

function subscribeHash(cb: () => void) {
  // Check once straight after the page wakes up: React keeps the server's
  // value ("") from the first render, so this makes it read the real hash.
  const t = setTimeout(cb, 0);
  window.addEventListener("hashchange", cb);
  return () => {
    clearTimeout(t);
    window.removeEventListener("hashchange", cb);
  };
}

/**
 * Search matches name, size and category, and is forgiving:
 * - "yoghurt" and "yogurt" are the same word
 * - "500ml" matches "500 ml"
 * - every word typed must match ("parfait 1 l"), in any order
 */
const CATEGORY_LABEL = new Map(CATEGORY_TABS.map((t) => [t.id, t.label]));

function normalise(text: string) {
  return text.toLowerCase().replace(/yoghurt/g, "yogurt").replace(/\s+/g, " ");
}

function matches(l: Listing, search: string) {
  const text = normalise(`${l.name} ${l.label} ${l.category} ${CATEGORY_LABEL.get(l.category) ?? ""}`);
  const compact = text.replace(/ /g, "");
  return normalise(search)
    .split(" ")
    .filter(Boolean)
    .every((word) => text.includes(word) || compact.includes(word));
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div role="search" className="relative mx-auto w-full max-w-[520px]">
      <label htmlFor="menu-search" className="sr-only">
        Search the menu
      </label>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        id="menu-search"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search parfait, granola, 1 L..."
        autoComplete="off"
        enterKeyHint="search"
        maxLength={60}
        // 16px text stops iPhones zooming in when the box is tapped.
        className="w-full rounded-full border border-line bg-white py-2.5 pl-10 pr-4 text-base outline-none focus:border-brand"
      />
    </div>
  );
}

function SectionHead({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="pb-4">
      <h2 className="text-lg font-bold min-[481px]:text-xl">{title}</h2>
      {subtitle && <p className="mt-0.5 text-[13px] text-muted min-[481px]:text-sm">{subtitle}</p>}
    </div>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 min-[481px]:gap-3.5 min-[721px]:grid-cols-3 min-[1001px]:grid-cols-4">
      {children}
    </div>
  );
}
