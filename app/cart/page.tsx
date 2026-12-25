import type { Metadata } from "next";
import { CartView } from "@/components/cart-view";
import { PageFade } from "@/components/page-fade";

export const metadata: Metadata = {
  title: "Your cart | Jarms Delight",
  // A cart is personal and changes all the time: keep it out of Google.
  robots: { index: false },
};

/**
 * The cart lives in the browser (localStorage), so the page itself is just a
 * static shell and <CartView> (a Client Component) fills it in. Prices come
 * from the server via priceCartAction, never from the browser.
 */
export default function CartPage() {
  return (
    <PageFade>
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[760px] px-3 py-section min-[481px]:px-4">
          <h1 className="pb-4 text-[28px] font-bold leading-tight min-[481px]:text-[34px]">Your cart</h1>
          <CartView />
        </div>
      </main>
    </PageFade>
  );
}
