/**
 * Turns what the owner typed into a price in KOBO, or null if it isn't a
 * sensible whole-naira price. Used on the server (the browser only previews).
 *
 * Accepts: "3500", "3,500", "₦3,500", "N3500", " 3 500 ".
 * Refuses: decimals ("3500.50"), negatives, letters, empty, under N100 or
 * over N500,000. Naira only: kobo amounts are never typed by hand.
 */
export const MIN_PRICE_NAIRA = 100;
export const MAX_PRICE_NAIRA = 500_000;

export function parseNairaToKobo(input: unknown): number | null {
  if (typeof input !== "string") return null;
  const s = input.trim().replace(/^(₦|ngn|n)\s*/i, "").replace(/[\s,]/g, "");
  if (!/^\d{1,7}$/.test(s)) return null;
  const naira = Number(s);
  if (naira < MIN_PRICE_NAIRA || naira > MAX_PRICE_NAIRA) return null;
  return naira * 100;
}
