import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * A Supabase client that acts AS the logged-in staff member.
 *
 * - Uses the publishable key plus the person's login cookie, so Row Level
 *   Security decides what they can read (staff policies use private.is_staff()).
 * - It never gets the secret key: if someone's login is stolen, the thief can
 *   only read what that person could, and cannot write anything directly.
 * - Only for /staff pages. The public menu uses createPublicClient (no cookies)
 *   because it is cached and shared by every visitor.
 */
export async function createStaffClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          // Pages can't set cookies (only Server Functions and the proxy can).
          // The proxy refreshes the login on every /staff request, so a page
          // skipping this is fine.
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {}
        },
      },
    }
  );
}
