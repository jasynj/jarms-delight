import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout-form";
import { IS_TEST_SITE } from "@/lib/test-site";
import { getDeliveryAreas, getPickupLocations, getStoreHours } from "@/lib/store-data";

export const metadata: Metadata = {
  title: "Checkout | Jarms Delight",
  robots: { index: false },
};

/**
 * Checkout. Opening hours, delivery areas and pickup places come from the (cached) database
 * for display; the Pay button's Server Function re-reads everything fresh.
 * The form itself is a Client Component because the cart is in localStorage.
 */
export default function CheckoutPage() {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[1000px] px-3 pb-14 min-[481px]:px-4">
        <h1 className="pb-2 pt-6 text-[28px] font-bold min-[481px]:pt-10 min-[481px]:text-[34px]">Checkout</h1>
        <Suspense fallback={<p className="py-10 text-muted">Loading checkout...</p>}>
          <CheckoutData />
        </Suspense>
      </div>
    </main>
  );
}

async function CheckoutData() {
  const [hours, areas, places] = await Promise.all([getStoreHours(), getDeliveryAreas(), getPickupLocations()]);
  // Address search shows only when the Google key is set; otherwise customers
  // type their address, exactly as before. (The key itself stays on the server.)
  const addressSearch = Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim());
  return <CheckoutForm hours={hours} areas={areas} places={places} addressSearch={addressSearch} testSite={IS_TEST_SITE} />;
}
