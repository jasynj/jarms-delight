import { allowCall, underDailyCap, autocomplete, MAX_QUERY, placesKey, SESSION_TOKEN, visitorHash } from "@/lib/places";

/**
 * POST { q, sessionToken } -> { suggestions: [{ placeId, main, secondary }] }
 * Used by the checkout address search. 503 { off: true } means "no key set,
 * hide the search"; checkout then works with the typed address only.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 1000) return Response.json({ error: "too_large" }, { status: 413 });
  let body: { q?: unknown; sessionToken?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const q = typeof body?.q === "string" ? body.q.trim() : "";
  const token = typeof body?.sessionToken === "string" ? body.sessionToken : "";
  if (q.length < 3 || q.length > MAX_QUERY || !SESSION_TOKEN.test(token)) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  if (!(await allowCall("places_autocomplete", visitorHash(req.headers), 60, 600))) {
    return Response.json({ error: "limited" }, { status: 429 });
  }
  // Checked after the input and the limit, so a bad or flooding caller is
  // refused the same way with or without a key.
  const key = placesKey();
  if (!key) return Response.json({ off: true }, { status: 503 });
  // Site-wide daily cap: past it, answer like "no key" so the search box hides.
  if (!(await underDailyCap("places_autocomplete"))) return Response.json({ off: true }, { status: 503 });
  try {
    return Response.json({ suggestions: await autocomplete(key, q, token) });
  } catch (e) {
    console.error("[places] autocomplete failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
