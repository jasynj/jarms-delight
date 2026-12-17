"use client";

import { useRef, useState } from "react";

/**
 * The sliding is plain CSS scroll-snap, so swiping works on phones before
 * this script loads. This only adds the round arrows (laptops), the dots,
 * the keyboard arrows, and keeps the dots in step when someone swipes.
 * No auto-rotate: the customer decides when to move on.
 */
export function GranolaStoryCarousel({
  count,
  label,
  className = "",
  children,
}: {
  count: number;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [atEnd, setAtEnd] = useState(false);

  function slides(): HTMLElement[] {
    return Array.from(track.current?.children ?? []) as HTMLElement[];
  }

  function go(i: number) {
    const el = track.current;
    const all = slides();
    if (!el || all.length === 0) return;
    const next = Math.max(0, Math.min(count - 1, i));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // offsetLeft of a slide minus the first slide's = how far to scroll.
    el.scrollTo({ left: all[next].offsetLeft - all[0].offsetLeft, behavior: reduce ? "auto" : "smooth" });
  }

  /** The card at the left edge right now (on laptops this differs from the
   * lit dot when the row is scrolled to the end). */
  function leftCard(): number {
    const el = track.current;
    const all = slides();
    if (!el || all.length < 2) return 0;
    return Math.round(el.scrollLeft / (all[1].offsetLeft - all[0].offsetLeft));
  }

  function onScroll() {
    const el = track.current;
    const all = slides();
    if (!el || all.length < 2) return;
    const step = all[1].offsetLeft - all[0].offsetLeft;
    const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
    setAtEnd(end);
    // On laptops 3 cards fit, so the last cards can never reach the left
    // edge. When the row is scrolled to the end, light up the last dot.
    setIndex(end ? count - 1 : Math.round(el.scrollLeft / step));
  }

  const arrow =
    "absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white text-[#CE3478] shadow-[0_6px_18px_rgba(34,34,34,0.18)] transition-opacity hover:bg-[#F8E5EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CE3478] disabled:pointer-events-none disabled:opacity-0 min-[769px]:grid";

  return (
    <div aria-roledescription="carousel" aria-label={label} className={`relative ${className}`}>
      <div className="relative">
        <button type="button" aria-label="Previous card" disabled={index === 0} onClick={() => go(leftCard() - 1)} className={`${arrow} -left-2`}>
          <Chevron flip />
        </button>
        <div
          ref={track}
          tabIndex={0}
          onScroll={onScroll}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              go(leftCard() + 1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              go(leftCard() - 1);
            }
          }}
          className="-mx-3 flex snap-x snap-mandatory scroll-px-3 gap-3 overflow-x-auto overscroll-x-contain px-3 pb-4 pt-1 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CE3478] motion-safe:scroll-smooth min-[481px]:-mx-4 min-[481px]:scroll-px-4 min-[481px]:gap-4 min-[481px]:px-4 [&::-webkit-scrollbar]:hidden"
        >
          {children}
        </div>
        <button
          type="button"
          aria-label="Next card"
          disabled={index >= count - 1 || atEnd}
          onClick={() => go(leftCard() + 1)}
          className={`${arrow} -right-2`}
        >
          <Chevron />
        </button>
      </div>

      <div className="mt-1 flex justify-center gap-2">
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Card ${i + 1} of ${count}`}
            aria-current={i === index}
            onClick={() => go(i)}
            className="grid h-6 w-6 place-items-center"
          >
            <span
              className={`block h-2 rounded-full transition-all motion-reduce:transition-none ${
                i === index ? "w-5 bg-[#CE3478]" : "w-2 bg-[#e8c9d6]"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={flip ? "rotate-180" : ""}
    >
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}
