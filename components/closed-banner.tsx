"use client";

import { useSyncExternalStore } from "react";
import { isOpenNow, reopenText, type DayHours } from "@/lib/store-hours";

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000); // re-check every minute
  return () => clearInterval(t);
};

/**
 * "We're closed" banner for the menu. Worked out in the BROWSER from the
 * opening hours, so the menu page itself can stay cached and fast: the server
 * doesn't need to know what time it is. Renders nothing during the server
 * render (the minute snapshot is 0 there), which avoids a hydration mismatch.
 */
export function ClosedBanner({ hours }: { hours: DayHours[] }) {
  const minute = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 60_000), () => 0);
  if (minute === 0) return null;
  const now = new Date(minute * 60_000);
  if (isOpenNow(hours, now)) return null;
  return (
    <div className="mx-auto mt-4 max-w-[640px] rounded-[14px] bg-plum px-4 py-3 text-center text-white">
      <p className="font-bold">We&apos;re closed right now.</p>
      <p className="mt-0.5 text-sm text-pink-100">
        {reopenText(hours, now)} You can still order now for delivery or pickup on an open day.
      </p>
    </div>
  );
}
