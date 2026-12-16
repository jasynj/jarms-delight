"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setAvailable } from "@/app/staff/actions";

/** One row: "Parfait 330 ml   [In stock]". Tap to flip. */
export function StockToggle({
  kind,
  id,
  label,
  available,
}: {
  kind: "size" | "topping";
  id: string;
  label: string;
  available: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function flip() {
    setError(null);
    start(async () => {
      const r = await setAvailable({ kind, id, available: !available });
      if (!r.ok) setError(r.message);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className={available ? "font-medium" : "text-muted line-through"}>{label}</span>
      <div className="text-right">
        <button
          onClick={flip}
          disabled={pending}
          aria-pressed={!available}
          className={`min-w-[110px] rounded-full px-4 py-2 text-sm font-bold disabled:opacity-60 ${
            available ? "bg-[#e8f6ee] text-[#1f5a3a]" : "bg-[#b00045] text-white"
          }`}
        >
          {pending ? "Saving..." : available ? "In stock" : "Sold out"}
        </button>
        {error && <p className="mt-1 text-xs text-brand-dark">{error}</p>}
      </div>
    </div>
  );
}
