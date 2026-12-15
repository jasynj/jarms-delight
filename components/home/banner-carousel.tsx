"use client";

import { useRef, useState } from "react";

/**
 * Swipeable banners. The sliding itself is plain CSS (scroll-snap), so it
 * works on phones even before this script loads. The script only adds the
 * arrows and dots, and keeps the dots in step when someone swipes.
 */
export function BannerCarousel({ children, count }: { children: React.ReactNode; count: number }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  function go(i: number) {
    const el = track.current;
    if (!el) return;
    const next = (i + count) % count; // wraps round at both ends
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  }

  return (
    <section aria-label="Featured" aria-roledescription="carousel" className="relative mt-4 min-[481px]:mt-5">
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        tabIndex={0}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-[18px] [scrollbar-width:none] motion-safe:scroll-smooth min-[481px]:rounded-3xl [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <div className="mt-3 flex items-center justify-center gap-3">
        <ArrowButton label="Previous banner" onClick={() => go(index - 1)}>
          &larr;
        </ArrowButton>
        <div className="flex gap-2">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Banner ${i + 1} of ${count}`}
              aria-current={i === index}
              onClick={() => go(i)}
              className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-brand" : "w-2.5 bg-line"}`}
            />
          ))}
        </div>
        <ArrowButton label="Next banner" onClick={() => go(index + 1)}>
          &rarr;
        </ArrowButton>
      </div>
    </section>
  );
}

function ArrowButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-plum hover:border-brand"
    >
      {children}
    </button>
  );
}
