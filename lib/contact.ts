/** One place for contact details, so the homepage, footer and pages agree. */

export const WHATSAPP_NUMBER = "2349086219969"; // international format, no "+"
export const WHATSAPP_DISPLAY = "+234 908 621 9969";
export const INSTAGRAM_HANDLE = "jarmsdelight";
export const KITCHEN_ADDRESS = "10b Adebayo Munis Close, Gbagada Phase 2, Shomolu, Lagos";
export const OPEN_HOURS_TEXT = "Monday to Saturday, 8am to 5pm (Lagos time)";

/**
 * Pickup places, for page copy only. Checkout reads the real days and hours
 * from the pickup_locations table, so update both if they change.
 */
export const PICKUP_TEXT =
  "Gbagada (our kitchen, Monday to Saturday, 8am to 5pm) or Dominion City, 75 Kudirat Abiola Way, Ikeja (Sundays, 9am to 2pm)";

/** A wa.me link that opens WhatsApp with a message already typed. */
export function whatsappLink(message?: string) {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
