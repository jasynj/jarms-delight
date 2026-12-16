import { REVIEWS } from "@/lib/reviews";

/** The review cards, used on the homepage and /testimonials. Callers decide whether to show them (showReviews()). */
export function ReviewCards() {
  return (
    <div className="grid grid-cols-1 gap-4 pt-4 min-[769px]:grid-cols-3">
      {REVIEWS.map((r) => (
        <figure key={r.name} className="flex flex-col gap-3 rounded-[20px] border border-line bg-white p-[22px]">
          <div className="text-lg tracking-[2px] text-brand" role="img" aria-label={`${r.stars} out of 5 stars`}>
            {"★".repeat(r.stars)}
          </div>
          <blockquote className="flex-1 leading-normal">&ldquo;{r.text}&rdquo;</blockquote>
          <figcaption className="flex items-center gap-2.5 text-sm">
            <span aria-hidden="true" className="grid h-[38px] w-[38px] flex-none place-items-center rounded-full bg-flamingo font-bold text-plum">
              {r.name[0]}
            </span>
            <span>
              <b className="block">{r.name}</b>
              <span className="text-[13px] text-muted">{r.detail}</span>
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
