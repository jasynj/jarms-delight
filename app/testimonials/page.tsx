import type { Metadata } from "next";
import Link from "next/link";
import { ReviewCards } from "@/components/review-cards";
import { whatsappLink } from "@/lib/contact";
import { REVIEWS_ARE_SAMPLE, showReviews } from "@/lib/reviews";

export const metadata: Metadata = {
  title: "What customers say | Jarms Delight",
};

// Same rule as the homepage: the sample reviews never show on the live site
// (see lib/reviews.ts). Until real ones are added, live visitors see
// "Reviews are coming soon."
export default function TestimonialsPage() {
  const show = showReviews();
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[1100px] px-4 pb-14 pt-8 min-[481px]:pt-12">
        <h1 className="text-[28px] font-bold leading-tight min-[481px]:text-[34px]">What customers say</h1>
        {show ? (
          <>
            {REVIEWS_ARE_SAMPLE && (
              <p className="mt-3">
                <span className="rounded-full border border-dashed border-brand bg-flamingo/40 px-3 py-1 text-[13px] font-semibold text-plum">
                  Sample reviews: made-up examples for the test site only
                </span>
              </p>
            )}
            <ReviewCards />
          </>
        ) : (
          <p className="mt-4 text-[17px]">Reviews are coming soon.</p>
        )}
        <p className="mt-6 text-[17px] leading-relaxed">
          We&apos;re finishing this page. For anything urgent,{" "}
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1f7a4d] underline">
            message us on WhatsApp
          </a>
          .
        </p>
        <p className="mt-8">
          <Link href="/menu" className="font-semibold text-brand-dark underline underline-offset-4">
            Back to the menu
          </Link>
        </p>
      </div>
    </main>
  );
}
