import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { PickupLocation } from "@/lib/pickup";
import type { DayHours } from "@/lib/store-hours";

/**
 * Public, rarely changing data for the checkout page: opening hours and
 * delivery areas. Cached like the menu (about once a minute) for DISPLAY.
 * The checkout Server Function re-reads both fresh before taking money.
 */

export type DeliveryArea = {
  id: string;
  name: string; // "Gbagada"
  zone: string; // "Zone 1"
  feeKobo: number | null; // null = custom quote on WhatsApp (Zone 8)
};

export async function getStoreHours(): Promise<DayHours[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("store");
  return fetchStoreHours();
}

/** Uncached: used by the server when it checks an order. */
export async function fetchStoreHours(): Promise<DayHours[]> {
  const { data, error } = await createPublicClient()
    .from("store_hours")
    .select("day_of_week, is_open, opens_at, closes_at")
    .order("day_of_week");
  if (error) throw new Error(`Could not load opening hours: ${error.message}`);
  return (data ?? []).map((h) => ({
    day: h.day_of_week,
    isOpen: h.is_open,
    opensAt: h.opens_at?.slice(0, 5) ?? null, // "08:00:00" -> "08:00"
    closesAt: h.closes_at?.slice(0, 5) ?? null,
  }));
}

export async function getDeliveryAreas(): Promise<DeliveryArea[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("store");
  return fetchDeliveryAreas();
}

/** Active areas of active zones (RLS hides the rest), cheapest zone first, A to Z. */
export async function fetchDeliveryAreas(): Promise<DeliveryArea[]> {
  const { data, error } = await createPublicClient()
    .from("delivery_areas")
    .select("id, name, zone:delivery_zones!inner(name, fee_kobo, sort_order)")
    .eq("is_active", true);
  if (error) throw new Error(`Could not load delivery areas: ${error.message}`);

  return (data ?? [])
    .map((a) => {
      const z = Array.isArray(a.zone) ? a.zone[0] : a.zone;
      return { area: { id: a.id, name: a.name, zone: z.name, feeKobo: z.fee_kobo }, sort: z.sort_order };
    })
    .sort((a, b) => a.sort - b.sort || a.area.name.localeCompare(b.area.name))
    .map((x) => x.area);
}

export async function getPickupLocations(): Promise<PickupLocation[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("store");
  return fetchPickupLocations();
}

/** Active pickup places (RLS hides the rest), in display order. Uncached. */
export async function fetchPickupLocations(): Promise<PickupLocation[]> {
  const { data, error } = await createPublicClient()
    .from("pickup_locations")
    .select("id, slug, name, address, open_days, opens_at, closes_at, preorder_cutoff_hours")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error(`Could not load pickup places: ${error.message}`);
  return (data ?? [])
    .filter((p) => p.opens_at && p.closes_at && p.open_days?.length)
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      address: p.address ?? "",
      openDays: p.open_days,
      opensAt: p.opens_at.slice(0, 5),
      closesAt: p.closes_at.slice(0, 5),
      cutoffHours: p.preorder_cutoff_hours ?? 0,
    }));
}
