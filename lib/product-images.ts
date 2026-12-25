/**
 * TEMPORARY: products.image_url is still empty in the database, so we fall
 * back to a local photo per category. Once real photos are uploaded and
 * image_url is filled in, this file can be deleted.
 */
const fallbackByCategory: Record<string, string> = {
  parfait: "/products/parfait.webp",
  yogurt: "/products/yogurt-tub.webp",
  granola: "/products/granola.webp",
  bread: "/products/bread.webp",
};

export function productImage(p: { imageUrl: string | null; category: string }) {
  return p.imageUrl ?? fallbackByCategory[p.category] ?? null;
}

/**
 * The yoghurt photo has a full background (wall and table), so it fills its
 * frame. The other photos sit on plain cream and are shown whole.
 */
export function productImageFit(src: string) {
  return src === fallbackByCategory.yogurt ? "object-cover" : "object-contain";
}
