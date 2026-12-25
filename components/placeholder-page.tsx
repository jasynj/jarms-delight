import Link from "next/link";
import { whatsappLink } from "@/lib/contact";
import { PageFade } from "@/components/page-fade";

/**
 * Simple page shell for pages we haven't written yet (policies etc.).
 * `children` replaces the default "We're finishing this page" line.
 */
export function PlaceholderPage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <PageFade>
      <main className="flex-1">
        <article className="mx-auto w-full max-w-[720px] px-4 py-section">
          <h1 className="text-[28px] font-bold leading-tight min-[481px]:text-[34px]">{title}</h1>
          <div className="mt-4 space-y-4 text-[17px] leading-relaxed">
            {children ?? (
              <p>
                We&apos;re finishing this page. For anything urgent,{" "}
                <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1f7a4d] underline">
                  message us on WhatsApp
                </a>
                .
              </p>
            )}
          </div>
          <p className="mt-8">
            <Link href="/menu" className="font-semibold text-brand-dark underline underline-offset-4">
              Back to the menu
            </Link>
          </p>
        </article>
      </main>
    </PageFade>
  );
}
