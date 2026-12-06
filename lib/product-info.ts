/**
 * TEMPORARY product page copy, one entry per category.
 *
 * PLACEHOLDER TEXT: every line must be checked with the owner before launch,
 * ALLERGENS ESPECIALLY. Wrong allergen information is a real safety risk.
 *
 * Why it lives in code for now: the products table has no description or
 * allergen columns yet. When the owner should edit this herself, it moves to
 * columns on products (description, ingredients, storage, allergens, care_note)
 * and this file is deleted. Same pattern as lib/menu-config.ts.
 */
export type ProductInfo = {
  description: string;
  ingredients: string;
  storage: string;
  allergens: string;
  care: { lead: string; text: string }; // the plum note under the accordions
};

const INFO: Record<string, ProductInfo> = {
  parfait: {
    description:
      "Thick Greek yogurt layered with crunchy granola and fresh fruit. Made fresh daily in Gbagada and kept chilled until it reaches you.",
    ingredients:
      "Greek yogurt (milk), granola (rolled oats, honey, almonds, cashews, coconut), seasonal fresh fruit.",
    storage: "Keep refrigerated. Best eaten the same day. Order a day ahead for 2.5 L and bigger.",
    allergens: "Contains milk, tree nuts (almonds, cashews) and oats (gluten).",
    care: { lead: "Keep refrigerated.", text: "Best eaten the same day. Order a day ahead for 2.5 L and bigger." },
  },
  yogurt: {
    description:
      "Thick, creamy Greek yogurt with no added sugar. Strained in small batches for a rich, tangy taste.",
    ingredients: "Milk, live yogurt cultures.",
    storage: "Keep refrigerated. Eat within 5 days of delivery.",
    allergens: "Contains milk.",
    care: { lead: "Keep refrigerated.", text: "Buckets are best ordered a day ahead." },
  },
  granola: {
    description:
      "Crunchy oven-baked granola with honey, nuts and coconut. Great with yogurt, milk or on its own.",
    ingredients: "Rolled oats, cashew nuts, almonds, mixed fruits, coconut, honey.",
    storage: "Store in a cool, dry place. Close the pack after opening.",
    allergens: "Contains oats (gluten) and tree nuts (almonds, cashews). Contains coconut.",
    care: { lead: "Baked fresh.", text: "Keeps for weeks in an airtight container." },
  },
  bread: {
    description: "Soft, fresh-baked bread, sliced and ready for breakfast or sandwiches.",
    ingredients: "Wheat flour, water, sugar, yeast, butter, salt.",
    storage: "Keep in a cool, dry place. Best within 3 days.",
    allergens: "Contains wheat (gluten) and milk. May contain egg and soy.",
    care: { lead: "Baked fresh.", text: "Freeze slices to keep them longer." },
  },
};

/** A new category without copy yet still gets a page, just with less text. */
const FALLBACK: ProductInfo = {
  description: "Made fresh by Jarms Delight in Lagos.",
  ingredients: "Ask us on WhatsApp for the full list.",
  storage: "Ask us on WhatsApp how best to store it.",
  allergens: "Ask us on WhatsApp before ordering if you have an allergy.",
  care: { lead: "Made fresh.", text: "Message us on WhatsApp with any questions." },
};

export function productInfo(category: string): ProductInfo {
  return INFO[category] ?? FALLBACK;
}
