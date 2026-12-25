import { ViewTransition } from "react";

/**
 * Soft fade between pages. Wrap a page's <main> in this.
 *
 * It lives in each page, not the layout: the layout stays put while you move
 * around, so enter and exit would never fire there. default="none" keeps
 * other updates (search, cart prices) from fading the whole page. The timing
 * is in globals.css. Browsers without support just switch pages as before.
 */
export function PageFade({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-fade" exit="page-fade" default="none">
      {children}
    </ViewTransition>
  );
}
