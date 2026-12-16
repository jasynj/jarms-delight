import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Google Places (New) for the checkout address search. SERVER ONLY: this file
 * reads GOOGLE_PLACES_API_KEY, which has no NEXT_PUBLIC_ prefix, so Next never
 * puts it in the browser bundle. Only route handlers import this file.
 *
 * Cost control:
 * - Results are limited to Lagos State (a hard rectangle, not just a hint).
 * - One session token per address search, sent with the autocomplete calls
 *   AND the final details call. Google then bills the typing as free and
 *   charges only for the one details lookup (Place Details Essentials).
 * - The details field mask asks for Essentials fields only.
 * - Per-visitor rate limits (database-backed, so they work on Vercel).
 */

// Lagos State, with a small margin: Badagry/Seme in the west to Ibeju-Lekki in
// the east, the coast in the south to Ikorodu/Alagbado in the north.
export const LAGOS_RECTANGLE = {
  low: { latitude: 6.36, longitude: 2.69 },
  high: { latitude: 6.73, longitude: 4.37 },
};

export const SESSION_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PLACE_ID = /^[A-Za-z0-9_-]{10,300}$/;
export const MAX_QUERY = 120;

let warned = false;
/** The key, or null. Logs one clear warning per server instance when it's missing. */
export function placesKey(): string | null {
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (key) return key;
  if (!warned) {
    warned = true;
    console.warn("[places] GOOGLE_PLACES_API_KEY is not set: checkout address search is off, customers type their address by hand.");
  }
  return null;
}

/** Hash of the visitor's IP (we never store the IP itself). */
export function visitorHash(h: Headers): string {
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`jarms-places:${ip}`).digest("hex");
}

/** true = allowed. Fails CLOSED (refuses) if the database can't be reached, to protect the Google bill. */
export async function allowCall(bucket: string, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
    p_bucket: bucket,
    p_key_hash: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[places] rate limit check failed", error.message);
    return false;
  }
  return data === true;
}

/** Site-wide calls allowed per Lagos day (Google's own quotas can't be lowered on the free trial). */
export const DAILY_CAP = { places_autocomplete: 3000, places_details: 300 } as const;

const capWarned = new Set<string>();
/**
 * true = allowed and counted. Over the cap, or if the database can't be
 * reached, it refuses (protects the Google bill) and logs one warning per
 * bucket per Lagos day on this server instance.
 */
export async function underDailyCap(bucket: keyof typeof DAILY_CAP): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("daily_cap_hit", { p_bucket: bucket, p_limit: DAILY_CAP[bucket] });
  if (error) {
    console.error("[places] daily cap check failed", error.message);
    return false;
  }
  if (data === true) return true;
  const day = new Date(Date.now() + 3600_000).toISOString().slice(0, 10); // Lagos is UTC+1
  if (!capWarned.has(`${bucket}:${day}`)) {
    capWarned.add(`${bucket}:${day}`);
    console.warn(`[places] daily cap reached for ${bucket} (${DAILY_CAP[bucket]} today, Lagos time): address search is off until midnight; customers type their address.`);
  }
  return false;
}

export type Suggestion = { placeId: string; main: string; secondary: string };

export async function autocomplete(key: string, input: string, sessionToken: string): Promise<Suggestion[]> {
  const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask":
        "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.text",
    },
    body: JSON.stringify({
      input,
      sessionToken,
      includedRegionCodes: ["ng"],
      locationRestriction: { rectangle: LAGOS_RECTANGLE },
      languageCode: "en",
    }),
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Places autocomplete HTTP ${res.status}`);
  const body = (await res.json()) as {
    suggestions?: {
      placePrediction?: {
        placeId?: string;
        text?: { text?: string };
        structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
      };
    }[];
  };
  return (body.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is NonNullable<typeof p> => Boolean(p?.placeId && PLACE_ID.test(p.placeId)))
    .slice(0, 5)
    .map((p) => ({
      placeId: p.placeId!,
      main: (p.structuredFormat?.mainText?.text ?? p.text?.text ?? "").slice(0, 120),
      secondary: (p.structuredFormat?.secondaryText?.text ?? "").slice(0, 160),
    }));
}

export type PlaceDetails = { placeId: string; formattedAddress: string; lat: number; lng: number };

/**
 * Looks the place up and saves what GOOGLE said into place_details_cache.
 * The order later copies the coordinates from that table, never from the
 * browser. Returns null for places outside Lagos State.
 */
export async function placeDetails(key: string, placeId: string, sessionToken: string): Promise<PlaceDetails | null> {
  const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?sessionToken=${encodeURIComponent(sessionToken)}&languageCode=en&regionCode=ng`;
  const res = await fetch(url, {
    headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "id,formattedAddress,location,addressComponents" },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (res.status === 404) return null; // a 400/403 (bad key, bad request) is an error, not "not in Lagos"
  if (!res.ok) throw new Error(`Places details HTTP ${res.status}`);
  const p = (await res.json()) as {
    id?: string;
    formattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
    addressComponents?: { longText?: string; shortText?: string; types?: string[] }[];
  };
  const lat = p.location?.latitude;
  const lng = p.location?.longitude;
  if (!p.id || !p.formattedAddress || typeof lat !== "number" || typeof lng !== "number") return null;

  const state = p.addressComponents?.find((c) => c.types?.includes("administrative_area_level_1"));
  const inLagosBox =
    lat >= LAGOS_RECTANGLE.low.latitude && lat <= LAGOS_RECTANGLE.high.latitude &&
    lng >= LAGOS_RECTANGLE.low.longitude && lng <= LAGOS_RECTANGLE.high.longitude;
  const stateIsLagos = !state || /lagos/i.test(`${state.longText} ${state.shortText}`);
  if (!inLagosBox || !stateIsLagos) return null;

  const details = { placeId: p.id, formattedAddress: p.formattedAddress.slice(0, 300), lat, lng };
  const { error } = await createAdminClient()
    .from("place_details_cache")
    .upsert({
      place_id: details.placeId,
      formatted_address: details.formattedAddress,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      fetched_at: new Date().toISOString(),
    });
  if (error) throw new Error(`place cache save failed: ${error.message}`);
  return details;
}
