import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createStaffClient } from "@/lib/supabase/server";

export type Staff = {
  userId: string;
  name: string;
  role: "owner" | "staff";
};

/**
 * Who is logged in, or null. "Logged in" alone is not enough: the person must
 * also have an ACTIVE row in staff_profiles. Switching is_active off in the
 * Supabase dashboard locks someone out on their next tap.
 */
export async function getStaff(): Promise<Staff | null> {
  const supabase = await createStaffClient();
  // getUser() checks the login with Supabase Auth (not just the cookie), so a
  // forged or logged-out cookie fails here.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // RLS lets a person read only their own profile row.
  const { data } = await supabase
    .from("staff_profiles")
    .select("full_name, role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data || !data.is_active) return null;

  return { userId: user.id, name: data.full_name ?? "Staff", role: data.role === "owner" ? "owner" : "staff" };
}

/** For staff pages: not staff -> straight to the login page. */
export async function requireStaff(): Promise<Staff> {
  // Marks the page as "per request" before anything reads the clock. The
  // Supabase login check reads Date.now() to see if the session has expired,
  // and Next 16 refuses clock reads that could end up in a prerendered page.
  await connection();
  const staff = await getStaff();
  if (!staff) redirect("/staff/login");
  return staff;
}
