import { createClient } from "@supabase/supabase-js";

/**
 * A Supabase client for reading PUBLIC data (menu, delivery areas).
 *
 * - Uses the publishable key, so it can only see what our RLS policies
 *   allow anonymous visitors to see.
 * - No login session: `persistSession: false` means it never reads or writes
 *   cookies. That matters because the menu is cached and shared by every
 *   visitor, so it must not depend on who is asking.
 *
 * Staff pages will use a different, cookie-aware client later.
 */
export function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Check .env.local and restart `npm run dev`."
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
