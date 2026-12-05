import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { BEST_SELLER_IDS, MENU_PRIORITY_IDS } from "@/lib/menu-config";

/**
 * One menu listing = one product + one size (a product_variants row).
 * Each listing gets its own card and, later, its own product page.
 */
export type Listing = {
  variantId: string;
  productId: string;
  name: string; // "Parfait"
  category: string; // "parfait"
  label: string; // "330 ml"
  priceKobo: number;
  isAvailable: boolean; // false = sold out (shown greyed, at the bottom)
  slug: string; // "parfait-330-ml", used in the product page URL
  imageUrl: string | null;
  isBestSeller: boolean;
};

/** "Parfait" + "330 ml" -> "parfait-330-ml" */
export function listingSlug(name: string, label: string): string {
  return `${name} ${label}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Reads the menu as a flat, ordered list of listings.
 *
 * Rules (decided 2026-12-05):
 * - Hidden products/sizes (is_active = false) are left out entirely.
 *   RLS already blocks them for anonymous visitors; the filters below make
 *   that explicit and also hold if this ever runs as staff.
 * - In-stock listings come first, in MENU_PRIORITY_IDS order.
 * - Sold-out listings (is_available = false) go to the bottom.
 *
 * Caching: "use cache" + cacheLife("minutes") means the database is asked at
 * most about once a minute, and every visitor gets the same fast result.
 * cacheTag("menu") lets the staff dashboard refresh it instantly later.
 *
 * Only display data lives here. Checkout will NOT trust these prices: it
 * re-reads prices and stock from the database on the server at pay time.
 */
export async function getMenu(): Promise<Listing[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("menu");

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, category, image_url, sort_order, variants:product_variants(id, label, price_kobo, is_available, sort_order)"
    )
    .eq("is_active", true)
    .eq("variants.is_active", true)
    .order("sort_order")
    .order("sort_order", { referencedTable: "variants" });

  if (error) {
    throw new Error(`Could not load the menu: ${error.message}`);
  }

  const listings: Listing[] = [];
  const rank = new Map<string, number>(); // variantId -> sort position
  for (const p of data ?? []) {
    for (const v of p.variants) {
      listings.push({
        variantId: v.id,
        productId: p.id,
        name: p.name,
        category: p.category,
        label: v.label,
        priceKobo: v.price_kobo,
        isAvailable: v.is_available,
        slug: listingSlug(p.name, v.label),
        imageUrl: p.image_url,
        isBestSeller: BEST_SELLER_IDS.includes(v.id),
      });
      rank.set(v.id, rankOf(v.id, p.sort_order, v.sort_order));
    }
  }

  return listings.sort(
    (a, b) =>
      Number(!a.isAvailable) - Number(!b.isAvailable) || // in stock first
      rank.get(a.variantId)! - rank.get(b.variantId)! // then by priority
  );
}

/** Lower = earlier. Listed ids keep their list position; new sizes go after. */
function rankOf(variantId: string, productSort: number, variantSort: number) {
  const i = MENU_PRIORITY_IDS.indexOf(variantId);
  return i !== -1 ? i : 10_000 + productSort * 100 + variantSort;
}
