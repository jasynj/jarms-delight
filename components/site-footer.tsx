import Image from "next/image";
import Link from "next/link";
import { NewsletterForm } from "@/components/newsletter-form";
import { INSTAGRAM_HANDLE, KITCHEN_ADDRESS, whatsappLink } from "@/lib/contact";

/*
 * Plum footer, three calm rows (the pattern most food brands use):
 *   1. newsletter, on its own across the top
 *   2. logo, then two short link columns
 *   3. small print: policies and copyright on one line
 *
 * The page layout (flex column + flex-1 main) keeps it at the bottom of the
 * window even when the page content is short.
 */

// Hardcoded on purpose: with cacheComponents on, `new Date()` in a component
// that's part of every page's prerendered shell fails the build. Update each
// January (or move the year into a small client component).
const COPYRIGHT_YEAR = 2026;

const EXPLORE = [
  { href: "/menu", label: "Menu" },
  { href: "/track", label: "Track my order" },
  { href: "/contact", label: "Contact and FAQ" },
];

// Short names so all four fit on one line on laptops.
const POLICIES = [
  { href: "/policies/refunds-and-cancellations", label: "Refunds" },
  { href: "/policies/delivery-and-pickup", label: "Delivery and pickup" },
  { href: "/policies/privacy", label: "Privacy" },
  { href: "/policies/terms", label: "Terms" },
];

const linkClass = "text-pink-100 underline-offset-4 hover:text-white hover:underline";

export function SiteFooter() {
  return (
    <footer className="site-chrome bg-plum text-white">
      <div className="mx-auto w-full max-w-[1100px] px-5 min-[481px]:px-4">
        {/* 1. Newsletter */}
        <section
          aria-labelledby="newsletter-heading"
          className="grid gap-5 border-b border-white/15 py-section min-[769px]:grid-cols-2 min-[769px]:gap-12"
        >
          <div>
            <h2 id="newsletter-heading" className="text-xl font-bold min-[769px]:text-2xl">
              Fresh news from Jarms Delight
            </h2>
            <p className="mt-2 max-w-[440px] text-[15px] text-pink-100">
              New flavours and promos. One or two emails a month, no more.
            </p>
          </div>
          <NewsletterForm />
        </section>

        {/* 2. Logo and links */}
        <div className="grid gap-10 py-section min-[769px]:grid-cols-2 min-[769px]:gap-12">
          <Link href="/" className="inline-block justify-self-start" aria-label="Jarms Delight home">
            <Image src="/brand/logo-main.svg" alt="Jarms Delight" width={462} height={357} className="h-auto w-[140px] min-[769px]:w-[170px]" />
          </Link>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-6">
            <FooterColumn title="Explore">
              {EXPLORE.map((l) => (
                <Link key={l.href} href={l.href} className={linkClass}>
                  {l.label}
                </Link>
              ))}
            </FooterColumn>
            <FooterColumn title="Find us">
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={`${linkClass} inline-flex items-center gap-2`}>
                <WhatsAppIcon />
                WhatsApp
              </a>
              <a
                href={`https://instagram.com/${INSTAGRAM_HANDLE}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} inline-flex items-center gap-2`}
              >
                <InstagramIcon />
                Instagram
              </a>
              <p className="text-pink-100">{KITCHEN_ADDRESS}</p>
            </FooterColumn>
          </nav>
        </div>

        {/* 3. Small print */}
        <div className="flex flex-col gap-4 border-t border-white/15 py-6 text-[13px] text-pink-100 min-[769px]:flex-row-reverse min-[769px]:items-center min-[769px]:justify-between">
          <nav aria-label="Policies" className="flex flex-wrap gap-x-5 gap-y-3">
            {POLICIES.map((l) => (
              <Link key={l.href} href={l.href} className={linkClass}>
                {l.label}
              </Link>
            ))}
          </nav>
          <p>&copy; {COPYRIGHT_YEAR} Jarms Delight Nigeria. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="mb-4 text-[15px] font-bold">{title}</h2>
      <div className="flex flex-col items-start gap-4 text-[15px] leading-snug">{children}</div>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 flex-none" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M3.5 20.5l1.25-4.3A8.6 8.6 0 1 1 7.9 19.4z" />
      <path
        d="M9.1 7.6c.3-.1.6 0 .7.3l.7 1.6c.1.3 0 .5-.1.7l-.6.7c.6 1.2 1.6 2.2 2.8 2.8l.7-.6c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.4.3.7-.3 1-1.2 1.6-2.2 1.5-3-.4-5.5-2.9-5.9-5.9-.1-1 .5-1.9 1.3-2.4z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 flex-none" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}
