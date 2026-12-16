import { formatNaira } from "@/lib/money";
import type { PricedLine } from "@/lib/pricing";

export const WHATSAPP_NUMBER = "2349086219969";

/**
 * A wa.me link with the cart typed out, for orders we take on WhatsApp
 * (Zone 8 and unlisted delivery areas). Prices are the server's, for reference;
 * the team confirms the final amount in the chat.
 */
export function whatsappOrderLink(reason: string, lines: PricedLine[], extra: string[] = []) {
  const items = lines
    .filter((l) => !l.problem)
    .map((l) => {
      const tops = l.toppings.length ? ` with ${l.toppings.map((t) => `${t.count} ${t.name}`).join(", ")}` : "";
      const note = l.note ? ` (note: ${l.note})` : "";
      return `- ${l.qty} × ${l.name} ${l.label}${tops}${note}: ${formatNaira(l.lineTotalKobo)}`;
    });
  const subtotal = lines.reduce((s, l) => s + (l.problem ? 0 : l.lineTotalKobo), 0);
  const text = [
    `Hello Jarms Delight, ${reason}`,
    "",
    ...items,
    `Items total: ${formatNaira(subtotal)}`,
    ...(extra.length ? ["", ...extra] : []),
  ].join("\n");
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}
