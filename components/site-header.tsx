import Image from "next/image";
import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <Image
            src="/brand/logo-mark.webp"
            alt=""
            width={44}
            height={40}
            priority
          />
          <span className="text-lg font-extrabold tracking-wide text-brand">
            JARMS DELIGHT
          </span>
        </Link>

        {/* Placeholder until the cart slice: shows where the cart will live. */}
        <span
          aria-disabled="true"
          className="rounded-full bg-brand px-4 py-2 text-base font-bold text-white"
        >
          Cart (0)
        </span>
      </div>
    </header>
  );
}
