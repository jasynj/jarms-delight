import type { Metadata, Viewport } from "next";

// Keep the staff area out of Google, and never send the page address to
// other sites (it can contain order ids).
export const metadata: Metadata = {
  title: "Staff | Jarms Delight",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// "cover" lets the phone tab bar sit right at the bottom edge; it pads itself
// with env(safe-area-inset-bottom) so it clears the iPhone home bar.
export const viewport: Viewport = { viewportFit: "cover" };

// .staff-area hides the customer header and footer (see globals.css).
export default function StaffLayout({ children }: LayoutProps<"/staff">) {
  return <div className="staff-area flex flex-1 flex-col bg-[#faf6f4]">{children}</div>;
}
