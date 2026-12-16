import { IS_TEST_SITE, TEST_SITE_TEXT } from "@/lib/test-site";

/** Slim strip above the header on the test site only. Hidden on staff pages (site-chrome). */
export function TestSiteBanner() {
  if (!IS_TEST_SITE) return null;
  return (
    <p role="note" className="site-chrome bg-ink px-3 py-1.5 text-center text-xs font-semibold leading-snug text-white">
      {TEST_SITE_TEXT}
    </p>
  );
}
