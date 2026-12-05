/**
 * Money is stored as whole kobo (integers) everywhere. 100 kobo = ₦1.
 * Only convert to naira at the very last moment, for display.
 */
const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

export function formatNaira(kobo: number): string {
  return naira.format(kobo / 100);
}
