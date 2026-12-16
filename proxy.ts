import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs before every /staff request (see `matcher` below). Two jobs:
 * 1. Refresh the staff login. Supabase logins expire after an hour; this
 *    swaps in a fresh one and writes it to the cookie, so staff stay logged in.
 * 2. Quick bounce: no login at all -> send to /staff/login.
 *
 * This is NOT the security check. Every staff page and every staff Server
 * Function checks the login AND the staff_profiles row again (lib/staff-auth.ts),
 * because a proxy can be misconfigured or skipped.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  // getUser() asks Supabase Auth to confirm the login (and refreshes it).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const onLogin = request.nextUrl.pathname === "/staff/login";
  if (!user && !onLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/staff/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Staff pages show customers' phone numbers and addresses: never let a
  // browser or shared phone keep a copy.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/staff", "/staff/:path*"],
};
