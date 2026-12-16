"use server";

import { headers } from "next/headers";
import { NEWSLETTER_CONSENT_TEXT, type NewsletterState } from "@/lib/newsletter";
import { allowCall, visitorHash } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Footer newsletter signup. Everything is checked HERE, not in the browser
 * (the browser's "required" checks are only a convenience and can be skipped).
 *
 * - Email: trimmed, lowercased, max 254 characters, simple format check.
 * - Consent: the checkbox must be ticked; we store OUR wording, never text
 *   sent from the browser.
 * - Honeypot: a hidden "website" field people never see. Bots that fill it
 *   get a fake success and nothing is saved.
 * - Rate limit: 5 tries per 10 minutes per visitor.
 * - Already subscribed: same success message, so nobody can test whether an
 *   address is on our list.
 * - Email addresses are never logged.
 */
const OK = "You're signed up. Thank you!";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function subscribeToNewsletter(_prev: NewsletterState, form: FormData): Promise<NewsletterState> {
  const rawEmail = String(form.get("email") ?? "").slice(0, 400);
  const keep = { email: rawEmail };

  if (String(form.get("website") ?? "") !== "") return { status: "ok", message: OK };

  const email = rawEmail.trim().toLowerCase();
  if (!email) return { status: "error", message: "Please enter your email address.", ...keep };
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return { status: "error", message: "That email address doesn't look right. Please check it, like name@example.com.", ...keep };
  }
  if (form.get("consent") !== "yes") {
    return { status: "error", message: "Please tick the box to say we can email you.", ...keep };
  }

  try {
    if (!(await allowCall("newsletter", visitorHash(await headers(), "jarms-newsletter"), 5, 600))) {
      return { status: "error", message: "Too many tries. Please wait a few minutes and try again.", ...keep };
    }
    const { error } = await createAdminClient()
      .from("newsletter_subscribers")
      .insert({ email, consent_text: NEWSLETTER_CONSENT_TEXT, source: "footer" });
    // 23505 = unique_violation: already on the list. Treat it as success.
    if (error && error.code !== "23505") {
      console.error("[newsletter] insert failed", error.code); // code only, never the address
      return { status: "error", message: "Something went wrong on our side. Please try again in a minute.", ...keep };
    }
  } catch {
    console.error("[newsletter] signup failed");
    return { status: "error", message: "Something went wrong on our side. Please try again in a minute.", ...keep };
  }
  return { status: "ok", message: OK };
}
