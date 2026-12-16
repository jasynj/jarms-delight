import Link from "next/link";

/**
 * Shown for /menu/<something> that isn't on the menu: hidden (is_active = false),
 * renamed, or mistyped. Friendly page instead of a bare 404 (decided 2026-12-12).
 * "/" redirects to /menu until the homepage exists, so this button still works.
 */
export default function ListingNotFound() {
  return (
    <main className="flex-1 px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Oops, we couldn&apos;t find that one</h1>
      <p className="mt-3 text-muted">It may have been renamed or taken off the menu.</p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-xl bg-brand px-5 py-2.5 text-base font-bold text-white hover:bg-brand-dark"
      >
        Back to home
      </Link>
    </main>
  );
}
