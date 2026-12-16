"use client";

import { useRef, useState } from "react";
import { REVIEWS } from "@/lib/reviews";

const buttonClass =
  "min-h-11 rounded-full border border-plum/20 px-4 text-sm font-semibold text-plum hover:border-plum focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-dark disabled:opacity-40 disabled:hover:border-plum/20";

export function ReviewCarousel() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  function goTo(next: number) {
    const element = track.current;
    if (!element || next < 0 || next >= REVIEWS.length) return;
    element.scrollTo({ left: next * element.clientWidth });
    setIndex(next);
  }

  return (
    <section
      id="testimonials"
      aria-labelledby="reviews-heading"
      aria-roledescription="carousel"
      className="mt-12 scroll-mt-28 rounded-[18px] bg-[#fff1f8] px-4 py-6 min-[481px]:rounded-3xl min-[481px]:px-8 min-[481px]:py-9"
    >
      <h2 id="reviews-heading" className="text-center text-xl font-bold text-plum min-[481px]:text-2xl">
        What customers say
      </h2>
      <div className="mx-auto mt-4 max-w-[720px]">
        <div
          id="customer-reviews"
          ref={track}
          role="group"
          aria-label="Customer reviews"
          tabIndex={0}
          onScroll={(event) => {
            const { clientWidth, scrollLeft } = event.currentTarget;
            if (clientWidth) setIndex(Math.round(Math.max(0, scrollLeft) / clientWidth));
          }}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-[16px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-dark [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {REVIEWS.map(({ text, name }) => (
            <div key={text} className="flex w-full shrink-0 snap-start">
              <figure className="flex min-h-40 w-full flex-col justify-center gap-4 rounded-[16px] border border-[#f2dce8] bg-white px-5 py-6 text-center min-[481px]:min-h-48 min-[481px]:px-10">
                <blockquote className="text-lg leading-relaxed font-medium break-words [text-wrap:pretty] min-[481px]:text-xl">
                  &ldquo;{text}&rdquo;
                </blockquote>
                <figcaption className="text-sm font-semibold text-plum">{name}</figcaption>
              </figure>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-center gap-3 min-[481px]:gap-5">
          <button type="button" aria-controls="customer-reviews" className={buttonClass} disabled={index === 0} onClick={() => goTo(index - 1)}>
            Previous
          </button>
          <p role="status" className="min-w-[55px] text-center text-sm whitespace-nowrap text-muted tabular-nums">
            {index + 1} of {REVIEWS.length}
          </p>
          <button type="button" aria-controls="customer-reviews" className={buttonClass} disabled={index === REVIEWS.length - 1} onClick={() => goTo(index + 1)}>
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
