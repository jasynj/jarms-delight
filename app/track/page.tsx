import type { Metadata } from "next";
import { TrackForm } from "@/components/track-form";
import { whatsappLink } from "@/lib/contact";
import { PageFade } from "@/components/page-fade";

export const metadata: Metadata = {
  title: "Track my order | Jarms Delight",
  description: "Check on your Jarms Delight order with your order number and phone number.",
  robots: { index: false },
};

export default function TrackLookupPage() {
  return (
    <PageFade>
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[520px] px-4 py-section">
          <h1 className="text-[28px] font-bold leading-tight min-[481px]:text-[34px]">Track my order</h1>
          <p className="mt-2 text-muted">
            Enter your order number (it&apos;s on your order page and starts with #) and the phone number you used at checkout.
          </p>
          <TrackForm />
          <p className="mt-6 text-sm text-muted">
            Lost your order number?{" "}
            <a href={whatsappLink("Hello Jarms Delight, I need help finding my order.")} className="font-semibold text-[#1f7a4d] underline">
              Message us on WhatsApp
            </a>{" "}
            with your name and phone number.
          </p>
        </div>
      </main>
    </PageFade>
  );
}
