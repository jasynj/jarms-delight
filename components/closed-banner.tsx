"use client";

import { useSyncExternalStore } from "react";
import { isOpenNow, reopenText, type DayHours } from "@/lib/store-hours";

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000); // re-check every minute
  return () => clearInterval(t);
};

/**
 * Slim "We're closed" strip above the header, in the same style as the test
 * site strip. Worked out in the BROWSER from the opening hours, so every page
 * can stay cached and fast: the server doesn't need to know what time it is.
 * Renders nothing during the server render (the minute snapshot is 0 there),
 * which avoids a hydration mismatch. Hidden on staff pages (site-chrome).
 */
export function ClosedBanner({ hours }: { hours: DayHours[] }) {
  const minute = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 60_000), () => 0);
  if (minute === 0) return null;
  const now = new Date(minute * 60_000);
  if (isOpenNow(hours, now)) return null;
  return (
    <p role="note" className="site-chrome bg-plum px-3 py-1.5 text-center text-xs font-semibold leading-snug text-white">
      We&apos;re closed right now. {reopenText(hours, now)} You can still order ahead.
    </p>
  );
}
