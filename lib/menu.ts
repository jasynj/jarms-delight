import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export type Variant = {
  id: string;
  label: string;
  price_kobo: number;
  is_available: boolean;
  sort_order: number;
};

export type Product = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  variants: Variant[];
};

/**
 * Reads the active menu: products and their active sizes, in display order.
 *
 * Cached with "use cache" so every visitor gets the same fast response and we
 * don't hit the database on every page view (customers are on slow data).
 * - cacheLife("minutes"): refreshed in the background about once a minute, so
 *   a price change or sold-out switch made in the Supabase dashboard shows up
 *   within a minute or two.
 * - cacheTag("menu"): later, when staff flip "sold out" from our own
 *   dashboard, we call updateTag("menu") to refresh it instantly.
 *
 * Throws on a database error instead of returning an empty menu, so a broken
 * connection shows an error page rather than a shop that looks empty.
 */
export async function getMenu(): Promise<Product[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("menu");

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, category, description, image_url, sort_order, variants:product_variants(id, label, price_kobo, is_available, sort_order)"
    )
    .eq("is_active", true)
    .eq("variants.is_active", true)
    .order("sort_order")
    .order("sort_order", { referencedTable: "variants" });

  if (error) {
    throw new Error(`Could not load the menu: ${error.message}`);
  }

  // Hide products that have no active sizes left (nothing to buy).
  return (data ?? []).filter((p) => p.variants.length > 0);
}
