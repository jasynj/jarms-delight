/**
 * TEMPORARY: products.image_url is still empty in the database, so we fall
 * back to a local photo per category. Once real photos are uploaded and
 * image_url is filled in, this file can be deleted.
 */
const fallbackByCategory: Record<string, string> = {
  parfait: "/products/parfait.webp",
  yogurt: "/products/yogurt.webp",
  granola: "/products/granola.webp",
  bread: "/products/bread.webp",
};

/** Sizes with their own photo, by slug (slugs are stored and never change). */
const fallbackBySlug: Record<string, string> = {
  "greek-yoghurt-paint-bucket": "/products/yogurt-tub.webp",
  "granola-250-g": "/products/granola-pedestal.webp",
  "granola-500-g": "/products/granola-500g.webp",
  "parfait-330-ml": "/products/parfait-330ml.webp",
  "parfait-500-ml": "/products/parfait-500ml.webp",
  "bread-family-size": "/products/bread-family.webp",
};

export function productImage(p: { imageUrl: string | null; category: string; slug?: string | null }) {
  return p.imageUrl ?? fallbackBySlug[p.slug ?? ""] ?? fallbackByCategory[p.category] ?? null;
}

const fullBackground = new Set(Object.values(fallbackBySlug));

/**
 * Photos with the default background (ribbed wall and table) fill their frame.
 * The older photos sit on plain cream and are shown whole.
 */
export function productImageFit(src: string) {
  return fullBackground.has(src) ? "object-cover" : "object-contain";
}
