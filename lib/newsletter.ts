/**
 * Newsletter wording, shared by the footer form (what people see) and the
 * server (what gets stored as their consent). If you change the checkbox
 * wording, new signups store the new wording; old rows keep what they agreed to.
 */
export const NEWSLETTER_CONSENT_TEXT =
  "Yes, email me news and offers from Jarms Delight. I can unsubscribe at any time.";

export type NewsletterState = { status: "idle" | "ok" | "error"; message: string | null; email?: string };
