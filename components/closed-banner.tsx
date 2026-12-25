"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { isOpenNow, reopenText, type DayHours } from "@/lib/store-hours";
import { useCart } from "@/lib/use-cart";

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000); // re-check every minute
  return () => clearInterval(t);
};

/**
 * Slim "We're closed" strip above the header, in the same style as the test
 * site strip. Tapping it goes to order for a later day: checkout if there is
 * something in the cart (the day is picked there), otherwise the menu.
 * Worked out in the BROWSER from the opening hours, so every page can stay
 * cached and fast: the server doesn't need to know what time it is.
 * Renders nothing during the server render (the minute snapshot is 0 there),
 * which avoids a hydration mismatch. Hidden on staff pages (site-chrome).
 */
export function ClosedBanner({ hours }: { hours: DayHours[] }) {
  const minute = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 60_000), () => 0);
  const target = useCart().length > 0 ? "/checkout" : "/menu";
  const path = usePathname();
  if (minute === 0) return null;
  const now = new Date(minute * 60_000);
  if (isOpenNow(hours, now)) return null;
  const look = "site-chrome block bg-plum px-3 py-1.5 text-center text-xs font-semibold leading-snug text-white";
  const text = `Closed now. ${reopenText(hours, now)}`;
  // Already there: a link to this same page would do nothing when tapped.
  if (path === target) {
    return (
      <p role="note" className={look}>
        {text} Order for later.
      </p>
    );
  }
  return (
    <Link href={target} className={`${look} hover:bg-plum-light`}>
      {text} <span className="whitespace-nowrap underline underline-offset-2">Order for later ›</span>
    </Link>
  );
}
