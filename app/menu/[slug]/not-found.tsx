import Link from "next/link";

/** Shown for /menu/<something> that isn't on the menu (renamed, hidden or mistyped). */
export default function ListingNotFound() {
  return (
    <main className="flex-1 px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">We couldn&apos;t find that item</h1>
      <p className="mt-3 text-muted">It may have been renamed or taken off the menu.</p>
      <Link href="/menu" className="mt-5 inline-block font-semibold text-brand-dark hover:underline">
        Back to the menu
      </Link>
    </main>
  );
}
