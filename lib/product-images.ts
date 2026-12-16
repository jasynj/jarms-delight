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

export function productImage(p: { imageUrl: string | null; category: string }) {
  return p.imageUrl ?? fallbackByCategory[p.category] ?? null;
}
