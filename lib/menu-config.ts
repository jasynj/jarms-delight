/**
 * Hand-picked menu settings, kept in code for v1 (decided 2026-12-05).
 *
 * Why here and not in the database (yet):
 * - There is no order data to rank "best sellers" by, so the list is chosen by hand.
 * - Changing these needs a code change and a deploy. If the owner wants to change
 *   them herself from the staff dashboard, they move to columns on
 *   product_variants (e.g. menu_priority, is_best_seller). That is a small change.
 *
 * Keys are product_variants.id values (UUIDs). We use ids, not names, so renaming
 * "500 ml" to "500ml" in the database doesn't silently break the list.
 */

/** Shown in the "Best sellers" box on the All tab, in this order. */
export const BEST_SELLER_IDS: readonly string[] = [
  "2152e2e6-facc-4028-a3f3-a817d374eb97", // Parfait 330 ml
  "6ce1f226-143d-4865-aeb2-2c656146cde9", // Greek yoghurt 1 L
  "db4e4876-e136-44d6-94a1-00ef4f2fc6e1", // Granola 500 g
  "2606eaa4-bee1-4bb8-9014-8211556115d1", // Bread Family size
];

/**
 * Menu order: earlier in the list = shown first. Hand-ordered so each row mixes
 * categories instead of starting with a full row of parfait.
 * Sizes not listed here (e.g. a new size added later) go after these, grouped
 * by product, so a new size never disappears; it just lands at the end.
 */
export const MENU_PRIORITY_IDS: readonly string[] = [
  "2152e2e6-facc-4028-a3f3-a817d374eb97", // Parfait 330 ml
  "6ce1f226-143d-4865-aeb2-2c656146cde9", // Greek yoghurt 1 L
  "db4e4876-e136-44d6-94a1-00ef4f2fc6e1", // Granola 500 g
  "2606eaa4-bee1-4bb8-9014-8211556115d1", // Bread Family size
  "19332c75-de1b-492f-8878-2998a81117e6", // Parfait 500 ml
  "8f72646b-69be-40d9-a1f4-0e7e980d523c", // Greek yoghurt 500 ml
  "04996484-c4bf-4fe7-b71d-831cf04cf09d", // Granola 250 g
  "be99d40d-acc8-4d24-aed8-80e2138be755", // Bread Small loaf
  "4e58e6de-327a-4a48-8962-de184ca1b516", // Parfait 1 L
  "576df76e-31aa-4501-be5c-7b144ef057b1", // Bread Burger loaves
  "4f7c140f-f7c0-4bbf-b5d1-7048801ca581", // Granola 1 kg
  "3819d26c-fde1-4d9a-ace4-911c78b8f4be", // Greek yoghurt Half paint bucket
  "b0868b34-e951-480d-8fa7-f8296dedadf6", // Parfait 2.5 L
  "c002bba2-33d8-4330-ab7a-75e1563a1b2b", // Granola 2.5 kg
  "356fa191-0235-4602-8757-2b6c031dc50b", // Greek yoghurt Paint bucket
  "e09404fa-893a-4d8d-beb0-6c8f4a4b5017", // Granola 5 kg
  "88c9173b-d8c6-49ae-85f8-2004d5528e12", // Parfait 5 L
  "74368875-89df-4a32-bff9-1b9213d5988e", // Bread Jumbo size
];

/** Tab labels, in tab order. A category with nothing on sale gets no tab. */
export const CATEGORY_TABS: readonly { id: string; label: string }[] = [
  { id: "parfait", label: "Parfaits" },
  { id: "yogurt", label: "Yogurt" },
  { id: "granola", label: "Granola" },
  { id: "bread", label: "Bread" },
];
