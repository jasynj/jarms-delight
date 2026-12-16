import { allowCall, underDailyCap, PLACE_ID, placeDetails, placesKey, SESSION_TOKEN, visitorHash } from "@/lib/places";

/**
 * POST { placeId, sessionToken } -> { placeId, formattedAddress }
 * The server looks the place up with Google and keeps the coordinates itself
 * (place_details_cache). The browser only gets the address text to show; the
 * order copies the coordinates from the database, so they can't be faked.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 1000) return Response.json({ error: "too_large" }, { status: 413 });
  let body: { placeId?: unknown; sessionToken?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const placeId = typeof body?.placeId === "string" ? body.placeId : "";
  const token = typeof body?.sessionToken === "string" ? body.sessionToken : "";
  if (!PLACE_ID.test(placeId) || !SESSION_TOKEN.test(token)) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  if (!(await allowCall("places_details", visitorHash(req.headers), 20, 600))) {
    return Response.json({ error: "limited" }, { status: 429 });
  }
  // Checked after the input and the limit, so a bad or flooding caller is
  // refused the same way with or without a key.
  const key = placesKey();
  if (!key) return Response.json({ off: true }, { status: 503 });
  // Site-wide daily cap: past it, answer like "no key" so the search box hides.
  if (!(await underDailyCap("places_details"))) return Response.json({ off: true }, { status: 503 });
  try {
    const d = await placeDetails(key, placeId, token);
    if (!d) return Response.json({ error: "outside_lagos" }, { status: 422 });
    return Response.json({ placeId: d.placeId, formattedAddress: d.formattedAddress });
  } catch (e) {
    console.error("[places] details failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
