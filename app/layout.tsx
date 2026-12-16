import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { TestSiteBanner } from "@/components/test-site-banner";
import { IS_TEST_SITE } from "@/lib/test-site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Jarms Delight | Greek yogurt, parfaits, granola and bread",
  description:
    "Order fresh Greek yogurt, parfaits, granola and bread from Jarms Delight. Delivery across Lagos, or pickup in Gbagada and Ikeja.",
  // Keep the test site out of Google. The live site is indexed normally.
  ...(IS_TEST_SITE ? { robots: { index: false, follow: false } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#e83598",
};

// Header and footer live in the layout so every page shares them.
// body is a flex column and each page's <main> is flex-1, which pushes the
// footer to the bottom of the window on short pages.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <TestSiteBanner />
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
