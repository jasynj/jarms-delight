import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About | Jarms Delight",
  description: "Jarms Delight is a family kitchen in Gbagada, Lagos, making Greek yogurt, parfaits, granola and bread.",
};

/*
 * TODO (Jason's mum): replace the placeholder story below with the real one:
 * how Jarms Delight started, who makes everything, what makes it different.
 * Keep paragraphs short: most people read this on a phone.
 */
export default function AboutPage() {
  return (
    <main className="flex-1">
      <article className="mx-auto w-full max-w-[720px] px-4 pb-14 pt-8 min-[481px]:pt-12">
        <Image src="/brand/logo-mark.webp" alt="" width={96} height={88} className="h-16 w-auto" priority />
        <h1 className="mt-4 text-[28px] font-bold leading-tight min-[481px]:text-[34px]">About Jarms Delight</h1>

        <div className="mt-5 space-y-4 text-[17px] leading-relaxed">
          <p>
            Jarms Delight is a family kitchen in Gbagada, Lagos. We make Greek yogurt, parfaits, granola and bread
            fresh, and deliver them across Lagos.
          </p>
          {/* TODO: placeholder paragraphs. Replace with the real story. */}
          <p className="text-muted">
            [Our story goes here: how it started, who makes everything, and why we care about doing it fresh.]
          </p>
          <p className="text-muted">
            [What makes our yogurt and parfaits different: ingredients, how they are made, how they are packed.]
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3 min-[481px]:grid-cols-3">
          {[
            ["Made fresh", "Everything is made in our own kitchen."],
            ["Delivery or pickup", "Delivered across Lagos, or collect free in Gbagada or at Dominion City, Ikeja."],
            ["Events welcome", "Bulk orders for parties, offices and church programmes."],
          ].map(([title, text]) => (
            <div key={title} className="rounded-[14px] bg-offwhite p-4">
              <b className="block">{title}</b>
              <span className="text-sm text-muted">{text}</span>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/menu" className="rounded-full bg-brand px-6 py-3 font-bold text-white hover:bg-brand-dark">
            See the menu
          </Link>
          <Link href="/contact" className="rounded-full border border-line px-6 py-3 font-semibold hover:border-brand">
            Contact and FAQ
          </Link>
        </div>
      </article>
    </main>
  );
}
