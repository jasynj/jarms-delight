/**
 * TEMPORARY: products.image_url is still empty in the database, so we fall
 * back to a local photo per category. Once real photos are uploaded and
 * image_url is filled in, this file can be deleted.
 */
const fallbackByCategory: Record<string, string> = {
  parfait: "/products/parfait.webp",
  granola: "/products/granola.webp",
};

export function productImage(p: { image_url: string | null; category: string }) {
  return p.image_url ?? fallbackByCategory[p.category] ?? null;
}
