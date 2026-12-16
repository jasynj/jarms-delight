/**
 * True everywhere except the real live site (Vercel "production").
 * Previews (preview.jarmsdelight.com, vercel.app links) and laptops count as
 * the test site: they show the "Test site" banner, the note by the Pay button,
 * and tell search engines not to list them.
 *
 * VERCEL_ENV is set by Vercel at build and run time and is not secret. It is
 * read on the server only; the checkout form gets the answer as a prop.
 */
export const IS_TEST_SITE = process.env.VERCEL_ENV !== "production";

export const TEST_SITE_TEXT =
  "Test site. We open for online orders on 3 January. Orders here are tests and won't be made or delivered.";
