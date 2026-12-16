import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { BannerCarousel } from "@/components/home/banner-carousel";
import { ProductCard } from "@/components/product-card";
import { OPEN_HOURS_TEXT, whatsappLink } from "@/lib/contact";
import { getMenu } from "@/lib/menu";
import { CATEGORY_TABS } from "@/lib/menu-config";
import { REVIEWS, REVIEWS_ARE_SAMPLE, showReviews } from "@/lib/reviews";

export const metadata: Metadata = {
  title: "Jarms Delight | Greek yogurt, parfaits, granola and bread in Lagos",
  description:
    "Fresh Greek yogurt, parfaits, granola and bread from our Gbagada kitchen. Order online and choose your delivery day across Lagos.",
};

/*
 * Product cut-outs (transparent background) for the banners and tiles.
 * Sizes are the real pixel sizes, so next/image can reserve the space and the
 * page doesn't jump while they load. Each is 19 to 42 KB.
 */
const CUT = {
  parfait: { src: "/products/cut/parfait.webp", w: 323, h: 484 },
  yogurt: { src: "/products/cut/yogurt.webp", w: 386, h: 447 },
  granola: { src: "/products/cut/granola.webp", w: 408, h: 461 },
  bread: { src: "/products/cut/bread.webp", w: 395, h: 562 },
} as const;
type CutName = keyof typeof CUT;

const CATEGORY_BLURB: Record<string, { cut: CutName; text: string }> = {
  parfait: { cut: "parfait", text: "Yogurt, granola and fresh fruit" },
  yogurt: { cut: "yogurt", text: "Thick, creamy Greek yogurt" },
  granola: { cut: "granola", text: "Crunchy oats, nuts and honey" },
  bread: { cut: "bread", text: "Soft, fresh family loaves" },
};

const EVENTS_MESSAGE =
  "Hello Jarms Delight, I'd like to order for an event.\nDate:\nNumber of guests:\nArea:\nWhat I'd like:";

export default function HomePage() {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[1100px] px-3 pb-12 min-[481px]:px-4">
        <BannerCarousel count={3}>
          <Slide
            tone="pink"
            eyebrow="Made fresh in Lagos"
            title="Greek yogurt, parfaits and granola, made fresh"
            text="Order online, choose your delivery day and pay securely. We deliver across Lagos."
            cta={{ href: "/menu", label: "Order now" }}
            art={["granola", "yogurt", "parfait"]}
            priority
          />
          <Slide
            tone="gold"
            eyebrow="Fresh bread"
            title="Soft family loaves from our kitchen"
            text="Add a loaf to any order. Delivered with the rest of your order on the day you choose."
            cta={{ href: "/menu#bread", label: "See the bread" }}
            art={["bread", "yogurt"]}
          />
          <Slide
            tone="plum"
            eyebrow="Events and catering"
            title="Parfait cups for your next event"
            text="Birthdays, office meetings, church programmes and weddings. Tell us the date and the number of guests."
            cta={{ href: "#events", label: "Plan your event" }}
            art={["parfait", "parfait", "granola"]}
          />
        </BannerCarousel>

        <Section title="Shop by category" subtitle="Everything is made fresh in our Gbagada kitchen">
          <div className="grid grid-cols-2 gap-2.5 pt-3.5 min-[481px]:gap-3.5 min-[721px]:grid-cols-4">
            {CATEGORY_TABS.map((c) => {
              const b = CATEGORY_BLURB[c.id];
              if (!b) return null;
              const img = CUT[b.cut];
              return (
                <Link
                  key={c.id}
                  href={`/menu#${c.id}`}
                  className="group flex flex-col overflow-hidden rounded-[18px] bg-offwhite transition-shadow hover:shadow-[0_10px_24px_rgba(94,26,65,0.18)]"
                >
                  <div className="relative h-[120px] min-[481px]:h-[170px]">
                    <Image
                      src={img.src}
                      alt=""
                      fill
                      sizes="(max-width: 720px) 45vw, 250px"
                      className="object-contain p-2 transition-transform duration-300 group-hover:scale-110 motion-reduce:transition-none"
                    />
                  </div>
                  <div className="px-3.5 pb-3.5 pt-2.5">
                    <b className="block text-[17px]">{c.label}</b>
                    <span className="text-[13px] text-muted">{b.text}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </Section>

        <Section
          title="Best sellers"
          subtitle="The most commonly ordered items and dishes from this store"
          action={{ href: "/menu", label: "See full menu →" }}
        >
          <Suspense fallback={<div className="h-60 animate-pulse rounded-[14px] bg-offwhite" />}>
            <BestSellers />
          </Suspense>
        </Section>

        <Section title="How to get your order" subtitle="Delivery, pickup and catering">
          <div className="grid grid-cols-1 gap-3.5 pt-3.5 min-[481px]:grid-cols-2 min-[1001px]:grid-cols-4">
            <Service icon={<TruckIcon />} title="Delivery across Lagos">
              Choose your area and delivery day at checkout. The delivery fee depends on your area.
            </Service>
            <Service icon={<CalendarIcon />} title="Order ahead">
              Order any time, even when we&apos;re closed. We deliver {OPEN_HOURS_TEXT.toLowerCase()}.
            </Service>
            <Service icon={<ChatIcon />} title="Free pickup">
              Choose Pickup at checkout: Gbagada (Mon to Sat) or Dominion City, Ikeja (Sundays). Need to change your time?{" "}
              <a href={whatsappLink("Hello Jarms Delight, I need to change my pickup.")} className="font-semibold text-brand-dark underline">
                Message us
              </a>
              .
            </Service>
            <Service icon={<PartyIcon />} title="Events and catering">
              Bulk parfaits, yogurt and granola for parties, offices and church events.
            </Service>
          </div>
        </Section>

        <section
          id="events"
          className="mt-12 grid scroll-mt-24 grid-cols-1 items-center gap-6 overflow-hidden rounded-[18px] bg-gradient-to-br from-plum-light to-plum-deep px-[22px] py-7 text-white min-[481px]:rounded-3xl min-[769px]:grid-cols-[1.1fr_0.9fr] min-[769px]:px-12 min-[769px]:py-10"
        >
          <div>
            <h2 className="text-[26px] font-bold leading-tight min-[769px]:text-[32px]">Catering for your event</h2>
            <p className="mt-2.5 max-w-[48ch] text-pink-100">
              We make parfait cups, yogurt and granola in bulk, packed and ready to serve.
            </p>
            <ul className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 text-[15px] min-[481px]:grid-cols-2">
              {["Birthdays and parties", "Office meetings", "Church programmes", "Weddings and owambe"].map((t) => (
                <li key={t}>
                  <span aria-hidden="true" className="mr-2 font-bold text-flamingo">
                    ✓
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <a
              href={whatsappLink(EVENTS_MESSAGE)}
              className="mt-6 inline-block rounded-full bg-white px-6 py-3 font-bold text-plum hover:bg-flamingo"
            >
              Chat with us on WhatsApp
            </a>
            <small className="mt-2.5 block text-[13px] text-pink-100">
              Tell us the date, the number of guests and what you&apos;d like.
            </small>
          </div>
          <Art names={["parfait", "granola", "parfait"]} plate className="order-first h-[200px] min-[769px]:order-none min-[769px]:h-[260px]" />
        </section>

        {showReviews() && <Reviews />}

        <section className="mt-12 flex flex-col items-start gap-5 rounded-[18px] bg-offwhite px-[18px] py-[22px] min-[481px]:flex-row min-[481px]:items-center min-[481px]:rounded-3xl min-[481px]:px-8 min-[481px]:py-7">
          <Image src="/brand/logo-mark.webp" alt="" width={96} height={88} className="h-[72px] w-auto flex-none" />
          <div>
            <h2 className="text-xl font-bold">About Jarms Delight</h2>
            <p className="mt-1.5 max-w-[60ch] text-muted">
              A family kitchen in Gbagada making Greek yogurt, parfaits, granola and bread, and delivering across Lagos.
            </p>
            <Link href="/about" className="mt-2 inline-block font-semibold text-brand-dark hover:underline">
              Read our story →
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

async function BestSellers() {
  const listings = await getMenu();
  const best = listings.filter((l) => l.isBestSeller && l.isAvailable);
  if (best.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-3.5 min-[481px]:gap-3.5 min-[721px]:grid-cols-3 min-[1001px]:grid-cols-4">
      {best.map((l) => (
        <ProductCard key={l.variantId} listing={l} showBestSellerTag={false} />
      ))}
    </div>
  );
}

function Reviews() {
  return (
    <Section title="What customers say" subtitle="Reviews from people who order from us">
      {REVIEWS_ARE_SAMPLE && (
        <p className="mt-3 flex justify-center">
          <span className="rounded-full border border-dashed border-brand bg-flamingo/40 px-3 py-1 text-[13px] font-semibold text-plum">
            Sample reviews
          </span>
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 pt-4 min-[769px]:grid-cols-3">
        {REVIEWS.map((r) => (
          <figure key={r.name} className="flex flex-col gap-3 rounded-[20px] border border-line bg-white p-[22px]">
            <div className="text-lg tracking-[2px] text-brand" role="img" aria-label={`${r.stars} out of 5 stars`}>
              {"★".repeat(r.stars)}
            </div>
            <blockquote className="flex-1 leading-normal">&ldquo;{r.text}&rdquo;</blockquote>
            <figcaption className="flex items-center gap-2.5 text-sm">
              <span aria-hidden="true" className="grid h-[38px] w-[38px] flex-none place-items-center rounded-full bg-flamingo font-bold text-plum">
                {r.name[0]}
              </span>
              <span>
                <b className="block">{r.name}</b>
                <span className="text-[13px] text-muted">{r.detail}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      {REVIEWS_ARE_SAMPLE && (
        <p className="mt-3 text-center text-[13px] text-muted">
          Made-up examples for the test site. They never show on the live site until real ones are added.
        </p>
      )}
    </Section>
  );
}

const TONES = {
  pink: {
    box: "bg-[linear-gradient(110deg,#fff_0%,#fde6f2_45%,var(--color-flamingo)_100%)]",
    eyebrow: "bg-white text-brand-dark",
    text: "text-muted",
    btn: "bg-brand text-white hover:bg-brand-dark",
  },
  gold: {
    box: "bg-[linear-gradient(110deg,#fffaf0_0%,#fff1cc_55%,var(--color-gold)_100%)]",
    eyebrow: "bg-white text-gold-ink",
    text: "text-muted",
    btn: "bg-brand text-white hover:bg-brand-dark",
  },
  plum: {
    box: "bg-gradient-to-br from-plum-light to-plum-deep text-white",
    eyebrow: "bg-white/15 text-white",
    text: "text-pink-100",
    btn: "bg-white text-plum hover:bg-flamingo",
  },
} as const;

function Slide({
  tone,
  eyebrow,
  title,
  text,
  cta,
  art,
  priority = false,
}: {
  tone: keyof typeof TONES;
  eyebrow: string;
  title: string;
  text: string;
  cta: { href: string; label: string };
  art: CutName[];
  priority?: boolean;
}) {
  const t = TONES[tone];
  return (
    <article
      className={`grid w-full flex-none snap-start grid-cols-1 items-center gap-4 px-5 py-6 min-[721px]:grid-cols-[1.15fr_0.85fr] min-[721px]:px-12 min-[721px]:py-10 ${t.box}`}
    >
      <div>
        <span className={`mb-3 inline-block rounded-full px-3 py-1 text-[13px] font-semibold ${t.eyebrow}`}>{eyebrow}</span>
        <h2 className="text-[28px] font-bold leading-[1.08] [text-wrap:balance] min-[721px]:text-[40px]">{title}</h2>
        <p className={`mt-3 max-w-[46ch] ${t.text}`}>{text}</p>
        <Link href={cta.href} className={`mt-5 inline-block rounded-full px-6 py-3 font-bold ${t.btn}`}>
          {cta.label}
        </Link>
      </div>
      <Art names={art} plate={tone === "plum"} priority={priority} className="hidden h-[290px] min-[721px]:block" />
    </article>
  );
}

/** Two or three cut-outs overlapping like a small shop display. */
const LAYOUTS: Record<number, string[]> = {
  2: ["left-[8%] top-[6%] h-[92%] w-[44%] -rotate-[4deg]", "left-[46%] top-[16%] h-[80%] w-[40%] rotate-[6deg]"],
  3: [
    "left-[4%] top-[20%] h-[72%] w-[32%] -rotate-[6deg]",
    "right-[4%] top-[20%] h-[72%] w-[32%] rotate-[6deg]",
    "left-[30%] top-[2%] h-[94%] w-[40%]",
  ],
};

function Art({
  names,
  plate = false,
  priority = false,
  className = "",
}: {
  names: CutName[];
  plate?: boolean;
  priority?: boolean;
  className?: string;
}) {
  const spots = LAYOUTS[names.length] ?? LAYOUTS[3];
  return (
    <div aria-hidden="true" className={`relative ${className}`}>
      {plate && (
        <span className="absolute left-1/2 top-1/2 aspect-square h-full -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_50%_40%,#fff_0%,#fde6f2_70%)]" />
      )}
      {names.map((n, i) => (
        <div key={i} className={`absolute ${spots[i]}`}>
          <Image
            src={CUT[n].src}
            alt=""
            fill
            sizes="200px"
            priority={priority && i === names.length - 1}
            className="object-contain object-bottom drop-shadow-[0_12px_14px_rgba(94,26,65,0.18)]"
          />
        </div>
      ))}
    </div>
  );
}

function Section({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="pt-8 min-[481px]:pt-12">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold min-[481px]:text-xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[13px] text-muted min-[481px]:text-sm">{subtitle}</p>}
        </div>
        {action && (
          <Link href={action.href} className="whitespace-nowrap text-sm font-semibold text-brand-dark hover:underline">
            {action.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Service({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[18px] border border-line bg-white px-[18px] py-5">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-[#fde6f2] text-brand-dark [&>svg]:h-6 [&>svg]:w-6">
        {icon}
      </div>
      <h3 className="font-bold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{children}</p>
    </div>
  );
}

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function TruckIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 7h11v9H3z" />
      <path d="M14 10h4l3 3v3h-7" />
      <circle cx="7" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </svg>
  );
}
function CalendarIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  );
}
function ChatIcon() {
  return (
    <svg {...iconProps}>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    </svg>
  );
}
function PartyIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 20l5-14 9 9z" />
      <path d="M14 4l1 2M19 9l2-1M17 3l-1 3" />
    </svg>
  );
}
