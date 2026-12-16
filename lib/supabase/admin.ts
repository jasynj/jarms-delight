import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * A Supabase client with the SECRET key. It bypasses Row Level Security, so:
 * - `import "server-only"` above makes the build FAIL if any browser code
 *   imports this file, so the key can never be shipped to a phone.
 * - Only use it for things anonymous visitors must not do directly:
 *   creating orders, marking them paid, reading one order by its tracking token.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_SECRET_KEY. Add it to .env.local and restart `npm run dev`.");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
