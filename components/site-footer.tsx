import Image from "next/image";
import Link from "next/link";
import { NewsletterForm } from "@/components/newsletter-form";
import { INSTAGRAM_HANDLE, KITCHEN_ADDRESS, whatsappLink } from "@/lib/contact";

/*
 * Plum footer. The page layout (flex column + flex-1 main) keeps it at the
 * bottom of the window even when the page content is short.
 *
 * Laptops: at least half the screen tall, logo + newsletter on the left,
 * three link columns on the right. Phones: one column, links in a 2-up grid.
 */

// Hardcoded on purpose: with cacheComponents on, `new Date()` in a component
// that's part of every page's prerendered shell fails the build. Update each
// January (or move the year into a small client component).
const COPYRIGHT_YEAR = 2026;

const EXPLORE = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/about", label: "About us" },
  { href: "/testimonials", label: "Testimonials" },
  { href: "/track", label: "Track my order" },
  { href: "/contact", label: "Contact and FAQ" },
];

const POLICIES = [
  { href: "/policies/refunds-and-cancellations", label: "Refunds and cancellations" },
  { href: "/policies/delivery-and-pickup", label: "Delivery and pickup" },
  { href: "/policies/privacy", label: "Privacy policy" },
  { href: "/policies/terms", label: "Terms and conditions" },
];

const linkClass = "text-pink-100 underline-offset-4 hover:text-white hover:underline";

export function SiteFooter() {
  return (
    <footer className="site-chrome bg-plum text-white">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col px-5 pb-8 pt-12 min-[721px]:px-8 lg:min-h-[50vh] lg:px-10 lg:pb-10 lg:pt-24">
        <div className="grid flex-1 grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left: logo, tagline, newsletter */}
          <div>
            <Link href="/" className="inline-block" aria-label="Jarms Delight home">
              <Image
                src="/brand/logo-main.svg"
                alt="Jarms Delight"
                width={462}
                height={357}
                className="h-auto w-[160px] lg:w-[240px]"
              />
            </Link>
            <p className="mt-5 max-w-[420px] text-[17px] leading-relaxed text-pink-100">
              Greek yogurt, parfaits, granola and bread, made fresh in Lagos.
            </p>

            <h2 className="mt-10 text-lg font-bold">Fresh news from Jarms Delight</h2>
            <p className="mt-1.5 max-w-[440px] text-[15px] text-pink-100">
              New flavours and promos. One or two emails a month, no more.
            </p>
            <NewsletterForm />
          </div>

          {/* Right: link columns */}
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 min-[600px]:grid-cols-3 lg:pt-2">
            <FooterColumn title="Explore">
              {EXPLORE.map((l) => (
                <Link key={l.href} href={l.href} className={linkClass}>
                  {l.label}
                </Link>
              ))}
            </FooterColumn>
            <FooterColumn title="Policies">
              {POLICIES.map((l) => (
                <Link key={l.href} href={l.href} className={linkClass}>
                  {l.label}
                </Link>
              ))}
            </FooterColumn>
            <FooterColumn title="Contact">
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
            </FooterColumn>
          </nav>
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col gap-2 border-t border-white/15 pt-6 text-[13px] text-pink-100 lg:mt-20 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
          <p>&copy; {COPYRIGHT_YEAR} Jarms Delight Nigeria. All rights reserved.</p>
          <p className="lg:text-center">{KITCHEN_ADDRESS}</p>
          <p>Designed by Chimdima Jason</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="mb-4 text-[15px] font-bold">{title}</h2>
      <div className="flex flex-col items-start gap-3 text-[15px] leading-snug">{children}</div>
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
