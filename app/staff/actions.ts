"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/staff-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createStaffClient } from "@/lib/supabase/server";

/*
 * Every function here can be called by ANY browser with a POST request, not
 * just by our buttons. So each one:
 * 1. checks who is logged in (getStaff) before doing anything,
 * 2. validates every input as if it came from an attacker,
 * 3. lets the database function decide if the move is allowed (it checks the
 *    role again and the order's current status, with the row locked).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------- Log in / log out ----------

export type LoginState = { error: string | null; email?: string };

export async function logIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 200);
  if (!email || !password) return { error: "Enter your email and password.", email };

  const supabase = await createStaffClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  // Same message for "no such email" and "wrong password", so nobody can use
  // this form to find out which emails have accounts.
  if (error) return { error: "That email and password don't match. Try again.", email };

  if (!(await getStaff())) {
    await supabase.auth.signOut();
    return { error: "This account isn't allowed into the staff area. Ask Jason to switch it on.", email };
  }
  redirect("/staff");
}

export async function logOut() {
  const supabase = await createStaffClient();
  await supabase.auth.signOut();
  redirect("/staff/login");
}

// ---------- Order buttons ----------

const ACTIONS = ["accept", "start", "send", "deliver", "ready", "collect", "reject", "mark_refunded", "undo"] as const;
type Action = (typeof ACTIONS)[number];

export type ActionResult = { ok: boolean; message: string };

const MESSAGES: Record<string, string> = {
  not_staff: "You're not logged in as staff any more. Log in again.",
  not_found: "We couldn't find this order.",
  changed: "Someone else just updated this order. The page has been refreshed: check it and try again.",
  not_allowed: "That step isn't allowed for this order right now.",
  owner_only: "Only the owner can undo a step.",
  rider_needed: "Enter the rider's name and phone number first.",
  reason_needed: "Write a short reason for the customer first.",
};

export async function orderAction(input: {
  orderId: string;
  action: string;
  expectedStatus: string;
  reason?: string;
  riderName?: string;
  riderPhone?: string;
}): Promise<ActionResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, message: MESSAGES.not_staff };

  const orderId = String(input?.orderId ?? "");
  const action = String(input?.action ?? "") as Action;
  const expected = String(input?.expectedStatus ?? "").slice(0, 40);
  if (!UUID.test(orderId) || !ACTIONS.includes(action) || !expected) {
    return { ok: false, message: "Something was wrong with that request. Refresh and try again." };
  }
  const reason = clip(input.reason, 200);
  const riderName = clip(input.riderName, 60);
  const riderPhone = clip(input.riderPhone, 20);
  if (riderPhone && !/^[+0-9 ()-]{7,20}$/.test(riderPhone)) {
    return { ok: false, message: "That rider phone number doesn't look right." };
  }

  // The database function checks the role itself from p_actor (the id we got
  // from Supabase Auth above), never from anything the browser sent.
  const { data, error } = await createAdminClient()
    .rpc("staff_order_action", {
      p_actor: staff.userId,
      p_order_id: orderId,
      p_action: action,
      p_expected_status: expected,
      p_reason: reason,
      p_rider_name: riderName,
      p_rider_phone: riderPhone,
    })
    .single<{ result: string; new_status: string | null }>();

  if (error || !data) {
    console.error("staff_order_action failed", error?.code, error?.message);
    return { ok: false, message: "Something went wrong. Try again in a moment." };
  }
  if (data.result !== "ok") return { ok: false, message: MESSAGES[data.result] ?? MESSAGES.not_allowed };
  return { ok: true, message: "Saved." };
}

// ---------- Sold out ----------

export async function setAvailable(input: { kind: string; id: string; available: boolean }): Promise<ActionResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, message: MESSAGES.not_staff };

  const kind = input?.kind === "size" || input?.kind === "topping" ? input.kind : null;
  const id = String(input?.id ?? "");
  if (!kind || !UUID.test(id) || typeof input.available !== "boolean") {
    return { ok: false, message: "Something was wrong with that request. Refresh and try again." };
  }

  const { data, error } = await createAdminClient().rpc("staff_set_available", {
    p_actor: staff.userId,
    p_kind: kind,
    p_id: id,
    p_available: input.available,
  });
  if (error || data !== "ok") {
    console.error("staff_set_available failed", error?.code, data);
    return { ok: false, message: data === "not_staff" ? MESSAGES.not_staff : "Couldn't save that. Try again." };
  }

  // The menu is cached for every visitor. Throw that copy away now so
  // customers see "Sold out" on their next page load, not up to an hour later.
  updateTag("menu");
  return { ok: true, message: "Saved." };
}

function clip(v: unknown, max: number): string | null {
  const s = typeof v === "string" ? v.trim().slice(0, max) : "";
  return s || null;
}
