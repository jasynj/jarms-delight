"use client";

import { useEffect } from "react";

/**
 * A small message that slides up from the bottom and hides itself after a few
 * seconds. role="alert" makes screen readers read it out straight away.
 * Sits above the phone "Pay" bar (bottom-24 on phones).
 */
export function Toast({ message, onDone, ms = 6000 }: { message: string | null; onDone: () => void; ms?: number }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, ms);
    return () => clearTimeout(t);
  }, [message, onDone, ms]);

  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-3 min-[769px]:bottom-6">
      <p
        role="alert"
        className="pointer-events-auto max-w-[480px] animate-[drop_.18s_ease-out] rounded-[14px] bg-ink px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(43,32,36,0.25)] motion-reduce:animate-none"
      >
        {message}
      </p>
    </div>
  );
}
