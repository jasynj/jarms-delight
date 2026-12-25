"use client";

import { useActionState } from "react";
import { subscribeToNewsletter } from "@/app/newsletter/actions";
import { NEWSLETTER_CONSENT_TEXT, type NewsletterState } from "@/lib/newsletter";

/*
 * Footer newsletter signup. The browser checks (type=email, required) are
 * only for convenience; the Server Function re-checks everything.
 */
export function NewsletterForm() {
  const [state, action, pending] = useActionState<NewsletterState, FormData>(subscribeToNewsletter, {
    status: "idle",
    message: null,
  });

  const done = state.status === "ok";

  // The aria-live message stays in the page the whole time, so screen readers
  // announce both errors and the final "You're signed up".
  return (
    <div className="w-full max-w-[520px] min-[769px]:justify-self-end">
      {!done && (
        <form action={action}>
          <div className="flex flex-col gap-2.5 min-[421px]:flex-row">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              maxLength={254}
              placeholder="Your email address"
              defaultValue={state.email}
              aria-describedby="newsletter-message"
              className="h-12 w-full min-w-0 rounded-full min-[421px]:flex-1 border border-white/25 bg-white px-4 text-base text-ink placeholder:text-muted focus:outline-2 focus:outline-offset-2 focus:outline-white"
            />
            <button
              type="submit"
              disabled={pending}
              className="h-12 flex-none rounded-full bg-brand px-6 font-bold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-70"
            >
              {pending ? "Signing up..." : "Sign me up"}
            </button>
          </div>

          <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-pink-100">
            <input type="checkbox" name="consent" value="yes" required className="mt-0.5 h-[18px] w-[18px] flex-none accent-brand" />
            <span>{NEWSLETTER_CONSENT_TEXT}</span>
          </label>

          {/* Honeypot: hidden from people and screen readers; bots tend to fill it. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="newsletter-website">Leave this empty</label>
            <input id="newsletter-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
        </form>
      )}
      <p
        id="newsletter-message"
        aria-live="polite"
        className={
          done ? "rounded-2xl bg-white/10 px-4 py-3 font-semibold text-white" : "mt-2 text-[13px] empty:mt-0 font-semibold text-flamingo"
        }
      >
        {state.message}
      </p>
    </div>
  );
}
