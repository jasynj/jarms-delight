"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCartCount } from "@/lib/use-cart";

// Main pages, shown in the header bar and the phone menu.
const NAV = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/track", label: "Track my order" },
  { href: "/contact", label: "Contact and FAQ" },
];

/**
 * Above 768px: logo | nav links | cart.
 * 768px and below: logo | cart + hamburger. The hamburger opens a dropdown
 * sheet under the header and dims the page behind it.
 *
 * This is a Client Component ("use client") because it has state (menu open?)
 * and reads the cart from localStorage, which only exists in the browser.
 */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const count = useCartCount();

  // Close the sheet on Escape, or when the window grows past phone width.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => window.innerWidth > 768 && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <>
      <header style={{ viewTransitionName: "site-header" }} className="site-chrome sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-[1100px] items-center justify-between gap-2 px-3 min-[481px]:px-4 min-[769px]:h-20 min-[769px]:gap-6">
          <Link href="/" className="flex flex-none items-center gap-2 min-[481px]:gap-3">
            <Image
              src="/brand/logo-mark.webp"
              alt=""
              width={52}
              height={48}
              priority
              className="h-[35px] w-[38px] object-contain min-[481px]:h-10 min-[481px]:w-11 min-[769px]:h-12 min-[769px]:w-[52px]"
            />
            <span className="whitespace-nowrap text-base font-extrabold tracking-wide text-brand min-[481px]:text-lg min-[769px]:text-[21px]">
              JARMS DELIGHT
            </span>
          </Link>

          <nav
            aria-label="Main"
            className="ml-auto hidden items-center gap-4 whitespace-nowrap text-[15px] font-medium min-[769px]:flex min-[1000px]:gap-8 min-[1000px]:text-base"
          >
            {NAV.map((item) => (
              <Link key={item.label} href={item.href} className="hover:text-brand-dark">
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex flex-none items-center gap-2">
            <Link
              href="/cart"
              aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
              className="inline-flex h-[42px] items-center gap-1.5 rounded-full bg-brand px-3.5 text-[15px] font-bold text-white hover:bg-brand-dark min-[769px]:h-[46px] min-[769px]:gap-2 min-[769px]:px-[18px] min-[769px]:text-base"
            >
              <BagIcon />
              <span>{count}</span>
            </Link>

            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              className="inline-flex size-[42px] items-center justify-center rounded-full hover:bg-offwhite min-[481px]:size-[46px] min-[769px]:hidden"
            >
              {open ? <CloseIcon /> : <BurgerIcon />}
            </button>
          </div>
        </div>

        {open && (
          <nav
            id="mobile-nav"
            aria-label="Mobile"
            className="absolute inset-x-0 top-full animate-[drop_.18s_ease-out] border-b border-line bg-white px-5 pb-4 pt-1 shadow-[0_12px_24px_rgba(43,32,36,0.12)] motion-reduce:animate-none min-[769px]:hidden"
          >
            {NAV.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-b border-line px-1 py-3.5 text-[17px] font-semibold last:border-b-0"
              >
                {item.label}
                <span aria-hidden className="text-[22px] font-normal text-muted">
                  ›
                </span>
              </Link>
            ))}
          </nav>
        )}
      </header>

      {/* Dimmed page behind the open sheet; tapping it closes the menu. */}
      {open && (
        <div
          aria-hidden
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-10 bg-ink/35 min-[769px]:hidden"
        />
      )}
    </>
  );
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-5 min-[769px]:size-[22px]">
      <path d="M6 7h12l-1 13H7L6 7z" />
      <path d="M9 7a3 3 0 0 1 6 0" />
    </svg>
  );
}

function BurgerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden className="size-[26px]">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden className="size-[26px]">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
