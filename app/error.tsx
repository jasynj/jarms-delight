"use client";

// Shown if loading the page fails (for example the database is unreachable).
// Error pages must be Client Components so the "Try again" button can work.
// retry() re-fetches the data and re-renders the page.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex max-w-md flex-1 py-16 flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold">Sorry, the menu didn&apos;t load</h1>
      <p className="text-muted">
        Check your connection and try again. You can also order on WhatsApp.
      </p>
      <div className="flex gap-3">
        <button
          onClick={() => retry()}
          className="rounded-xl bg-brand px-5 py-2.5 text-base font-bold text-white"
        >
          Try again
        </button>
        <a
          href="https://wa.me/2349086219969"
          className="rounded-xl border border-line px-5 py-2.5 text-base font-semibold"
        >
          WhatsApp
        </a>
      </div>
    </main>
  );
}
