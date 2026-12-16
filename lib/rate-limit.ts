import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Per-visitor rate limiting, shared by server code (Places search, newsletter).
 * Counts live in the database (public.rate_limit_hit), because serverless
 * functions on Vercel don't share memory.
 */

/** Hash of the visitor's IP with a per-feature salt (we never store the IP itself). */
export function visitorHash(h: Headers, salt: string): string {
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

/**
 * true = allowed (and counted). Fails CLOSED (refuses) if the database can't
 * be reached, so an outage can't be used to skip the limit.
 */
export async function allowCall(bucket: string, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
    p_bucket: bucket,
    p_key_hash: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error(`[rate-limit] ${bucket} check failed`, error.message);
    return false;
  }
  return data === true;
}
