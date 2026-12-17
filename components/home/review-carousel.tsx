"use client";

import { useEffect, useRef, useState } from "react";
import { REVIEWS } from "@/lib/reviews";

const buttonClass =
  "grid size-11 place-items-center rounded-full border border-line bg-white text-plum hover:border-plum hover:bg-offwhite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-dark disabled:opacity-35 disabled:hover:border-line disabled:hover:bg-white";

function cardStep(track: HTMLDivElement) {
  const [first, second] = track.children;
  return first instanceof HTMLElement && second instanceof HTMLElement
    ? second.offsetLeft - first.offsetLeft
    : track.clientWidth;
}

export function ReviewCarousel() {
  const track = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ first: 0, visible: 1 });

  function syncPosition(element: HTMLDivElement) {
    const step = cardStep(element);
    const width = element.firstElementChild?.getBoundingClientRect().width ?? 0;
    if (!step || !width) return;

    const visible = Math.max(1, Math.floor((element.clientWidth - width + 1) / step) + 1);
    const first = Math.min(
      Math.max(0, REVIEWS.length - visible),
      Math.round(Math.max(0, element.scrollLeft) / step),
    );
    setPosition((current) =>
      current.first === first && current.visible === visible ? current : { first, visible },
    );
  }

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const observer = new ResizeObserver(() => syncPosition(element));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function move(by: number) {
    const element = track.current;
    if (!element) return;
    element.scrollTo({ left: (position.first + by) * cardStep(element) });
  }

  const first = position.first + 1;
  const last = Math.min(REVIEWS.length, position.first + position.visible);

  return (
    <section
      id="testimonials"
      aria-labelledby="reviews-heading"
      aria-roledescription="carousel"
      className="mt-12 scroll-mt-28"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="reviews-heading" className="text-xl font-bold tracking-tight min-[481px]:text-2xl">
          What customers say
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label="Previous review"
            aria-controls="customer-reviews"
            className={buttonClass}
            disabled={first === 1}
            onClick={() => move(-1)}
          >
            <Arrow direction="left" />
          </button>
          <button
            type="button"
            aria-label="Next review"
            aria-controls="customer-reviews"
            className={buttonClass}
            disabled={last === REVIEWS.length}
            onClick={() => move(1)}
          >
            <Arrow direction="right" />
          </button>
        </div>
      </div>

      <div
        id="customer-reviews"
        ref={track}
        role="group"
        aria-label="Customer reviews"
        tabIndex={0}
        onScroll={(event) => syncPosition(event.currentTarget)}
        className="relative grid snap-x snap-mandatory auto-cols-[calc(100%-2.75rem)] grid-flow-col gap-3 overflow-x-auto overscroll-x-contain rounded-[18px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-dark [scrollbar-width:none] sm:auto-cols-[calc((100%-1rem)/2)] sm:gap-4 lg:auto-cols-[calc((100%-2rem)/3)] [&::-webkit-scrollbar]:hidden"
      >
        {REVIEWS.map(({ text, name }) => (
          <figure key={text} className="flex min-h-[212px] snap-start flex-col rounded-[18px] border border-line bg-offwhite px-5 py-4 sm:px-6">
            <span aria-hidden="true" className="h-9 text-[52px] leading-none font-bold text-brand-dark">
              &ldquo;
            </span>
            <blockquote className="flex-1 pt-1 pb-4 text-base leading-relaxed font-medium break-words">
              {text}
            </blockquote>
            <figcaption className="border-t border-line pt-3 text-sm font-semibold text-plum">{name}</figcaption>
          </figure>
        ))}
      </div>

      <p role="status" className="mt-2.5 text-right text-xs text-muted tabular-nums">
        {first === last ? first : `${first}–${last}`} of {REVIEWS.length}
      </p>
    </section>
  );
}

function Arrow({ direction }: { direction: "left" | "right" }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5">
      <path
        d={direction === "left" ? "M12 5 7 10l5 5" : "m8 5 5 5-5 5"}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
