import type { Metadata } from "next";
import Link from "next/link";
import { INSTAGRAM_HANDLE, KITCHEN_ADDRESS, OPEN_HOURS_TEXT, PICKUP_TEXT, WHATSAPP_DISPLAY, whatsappLink } from "@/lib/contact";
import { PageFade } from "@/components/page-fade";

export const metadata: Metadata = {
  title: "Contact and FAQ | Jarms Delight",
  description: "Reach Jarms Delight on WhatsApp or Instagram, and answers to common questions about ordering and delivery.",
};

/*
 * FAQ answers follow the decisions made so far (delivery or pickup at two
 * places, both paid online with Paystack; changes, problems and bulk orders
 * on WhatsApp; full refund if we can't make an order).
 * TODO (Jason's mum): check the wording and add any questions customers often ask.
 */
const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "Where do you deliver?",
    a: "Across Lagos. Choose your area at checkout to see the delivery fee. If your area isn't listed, message us on WhatsApp.",
  },
  {
    q: "When will my order arrive?",
    a: `You choose the delivery day at checkout. We deliver ${OPEN_HOURS_TEXT.toLowerCase()}. You can order any time, even when we're closed.`,
  },
  {
    q: "Can I pick up my order?",
    a: `Yes. Choose Pickup at checkout and pay online. Pickup is free, at ${PICKUP_TEXT}. If you can't make your pickup time, or need to change anything, message us on WhatsApp.`,
  },
  {
    q: "How do I pay?",
    a: "Online with Paystack: card, bank transfer or USSD. Paystack emails you a receipt.",
  },
  {
    q: "How do I know my order was received?",
    a: "After paying you're taken to your order page, which shows each step: accepted, being made, then out for delivery or ready for pickup. Keep that page, or message us your order number.",
  },
  {
    q: "What if you can't make my order?",
    a: "If we can't make it, we'll reject it with a short reason and refund your payment in full through Paystack.",
  },
  {
    q: "Do you do events and large orders?",
    a: "Yes: birthdays, offices, church programmes and weddings. Large orders are arranged on WhatsApp so we can plan the date and quantities with you.",
  },
  {
    q: "How should I store my yogurt and parfait?",
    // TODO (Jason's mum): confirm how long each product keeps.
    a: "Keep them in the fridge and enjoy them fresh.",
  },
];

export default function ContactPage() {
  return (
    <PageFade>
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[720px] px-4 py-section">
          <h1 className="text-[28px] font-bold leading-tight min-[481px]:text-[34px]">Contact us</h1>
          <p className="mt-2 text-muted">The quickest way to reach us is WhatsApp.</p>

          <div className="mt-5 grid grid-cols-1 gap-3 min-[481px]:grid-cols-2">
            <a
              href={whatsappLink("Hello Jarms Delight, ")}
              className="rounded-[14px] bg-[#1f7a4d] p-4 text-white hover:bg-[#176039]"
            >
              <b className="block">WhatsApp</b>
              <span className="text-sm">{WHATSAPP_DISPLAY}</span>
            </a>
            <a
              href={`https://instagram.com/${INSTAGRAM_HANDLE}`}
              className="rounded-[14px] border border-line bg-white p-4 hover:border-brand"
            >
              <b className="block">Instagram</b>
              <span className="text-sm text-muted">@{INSTAGRAM_HANDLE}</span>
            </a>
          </div>

          <dl className="mt-5 space-y-2 rounded-[14px] bg-offwhite p-4 text-sm">
            <div>
              <dt className="inline font-semibold">Hours: </dt>
              <dd className="inline">{OPEN_HOURS_TEXT}</dd>
            </div>
            <div>
              <dt className="inline font-semibold">Kitchen: </dt>
              <dd className="inline">{KITCHEN_ADDRESS}</dd>
            </div>
            <div>
              <dt className="inline font-semibold">Pickup: </dt>
              <dd className="inline">{PICKUP_TEXT}. Order and pay online; changes on WhatsApp.</dd>
            </div>
          </dl>

          <h2 id="faq" className="mt-section scroll-mt-24 text-2xl font-bold">
            Questions
          </h2>
          {/* <details> opens and closes with no JavaScript. */}
          <div className="mt-4 divide-y divide-line rounded-[14px] border border-line bg-white">
            {FAQ.map((item) => (
              <details key={item.q} className="group px-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span aria-hidden="true" className="text-xl leading-none text-brand transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="pb-4 text-muted">{item.a}</p>
              </details>
            ))}
          </div>

          <Link href="/menu" className="mt-section inline-block rounded-full bg-brand px-6 py-3 font-bold text-white hover:bg-brand-dark">
            See the menu
          </Link>
        </div>
      </main>
    </PageFade>
  );
}
