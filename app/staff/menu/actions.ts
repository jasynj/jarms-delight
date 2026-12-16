"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import sharp from "sharp";
import { getStaff } from "@/lib/staff-auth";
import { parseNairaToKobo } from "@/lib/parse-naira";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Owner-only menu editing. Every function here can be called by ANY browser
 * with a hand-made POST, so each one:
 * 1. checks the login AND that the person is the owner (getStaff + role),
 * 2. validates every input as if it came from an attacker (prices are typed
 *    naira, converted to kobo HERE; a kobo number from the browser is never used),
 * 3. lets the database function owner_menu_change check the role again and
 *    write the change and its log row together.
 * Then the cached menu is thrown away so customers see the change in seconds.
 */

export type MenuResult = { ok: boolean; message: string; id?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORIES = ["parfait", "yogurt", "granola", "bread"];

const MESSAGES: Record<string, string> = {
  not_staff: "You're not logged in any more. Log in again.",
  owner_only: "Only the owner can change the menu.",
  not_found: "We couldn't find that item. Refresh the page.",
  bad_price: "Enter a whole naira price between ₦100 and ₦500,000, like 3500.",
  bad_name: "Enter a product name (2 to 60 letters).",
  bad_label: "Enter a size name, like 330 ml or Small loaf.",
  bad_category: "Choose a category.",
  duplicate: "That name is already on the menu.",
  needs_size: "Add at least one size before showing this product.",
  bad_input: "Something was wrong with that request. Refresh and try again.",
};

async function requireOwner(): Promise<{ userId: string } | MenuResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, message: MESSAGES.not_staff };
  if (staff.role !== "owner") return { ok: false, message: MESSAGES.owner_only };
  return { userId: staff.userId };
}

async function change(userId: string, action: string, data: Record<string, unknown>): Promise<MenuResult> {
  const { data: row, error } = await createAdminClient()
    .rpc("owner_menu_change", { p_actor: userId, p_action: action, p_data: data })
    .single<{ result: string; new_id: string | null }>();
  if (error || !row) {
    console.error("owner_menu_change failed", action, error?.code, error?.message);
    return { ok: false, message: "Couldn't save that. Try again in a moment." };
  }
  if (row.result !== "ok") return { ok: false, message: MESSAGES[row.result] ?? MESSAGES.bad_input };
  updateTag("menu"); // customers see it on their next page load
  return { ok: true, message: "Saved.", id: row.new_id ?? undefined };
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// ---------- Products ----------

export async function addProduct(input: {
  name: unknown;
  category: unknown;
  description: unknown;
  allowsToppings: unknown;
}): Promise<MenuResult> {
  const who = await requireOwner();
  if ("ok" in who) return who;
  const name = text(input?.name, 60);
  const category = text(input?.category, 20);
  if (name.length < 2) return { ok: false, message: MESSAGES.bad_name };
  if (!CATEGORIES.includes(category)) return { ok: false, message: MESSAGES.bad_category };
  return change(who.userId, "add_product", {
    name,
    category,
    description: text(input?.description, 300),
    allows_toppings: input?.allowsToppings === true,
  });
}

export async function setActive(input: { kind: unknown; id: unknown; active: unknown }): Promise<MenuResult> {
  const who = await requireOwner();
  if ("ok" in who) return who;
  const kind = input?.kind;
  if (!(kind === "product" || kind === "size" || kind === "topping")) return { ok: false, message: MESSAGES.bad_input };
  if (typeof input.id !== "string" || !UUID.test(input.id) || typeof input.active !== "boolean") {
    return { ok: false, message: MESSAGES.bad_input };
  }
  return change(who.userId, `set_${kind}_active`, { id: input.id, active: input.active });
}

// ---------- Sizes and prices ----------

export async function addSize(input: { productId: unknown; label: unknown; price: unknown }): Promise<MenuResult> {
  const who = await requireOwner();
  if ("ok" in who) return who;
  if (typeof input?.productId !== "string" || !UUID.test(input.productId)) return { ok: false, message: MESSAGES.bad_input };
  const label = text(input.label, 40);
  if (!label) return { ok: false, message: MESSAGES.bad_label };
  const priceKobo = parseNairaToKobo(input.price);
  if (priceKobo === null) return { ok: false, message: MESSAGES.bad_price };
  return change(who.userId, "add_size", { id: input.productId, label, price_kobo: priceKobo });
}

/** kind "size" = product_variants, "topping" = toppings. `price` is what the owner typed, in naira. */
export async function setPrice(input: { kind: unknown; id: unknown; price: unknown }): Promise<MenuResult> {
  const who = await requireOwner();
  if ("ok" in who) return who;
  if (!(input?.kind === "size" || input?.kind === "topping")) return { ok: false, message: MESSAGES.bad_input };
  if (typeof input.id !== "string" || !UUID.test(input.id)) return { ok: false, message: MESSAGES.bad_input };
  const priceKobo = parseNairaToKobo(input.price);
  if (priceKobo === null) return { ok: false, message: MESSAGES.bad_price };
  return change(who.userId, `set_${input.kind}_price`, { id: input.id, price_kobo: priceKobo });
}

// ---------- Photos ----------

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Photo for a product. The browser shrinks it first, but we check everything
 * again here: real image bytes (not just the file name), JPEG/PNG/WebP only,
 * 5 MB max. Then we re-encode it ourselves as an 800px WebP, which also strips
 * anything hidden in the file (location data, scripts in metadata).
 */
export async function uploadPhoto(form: FormData): Promise<MenuResult> {
  const who = await requireOwner();
  if ("ok" in who) return who;
  const productId = form.get("productId");
  const file = form.get("photo");
  if (typeof productId !== "string" || !UUID.test(productId)) return { ok: false, message: MESSAGES.bad_input };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose a photo first." };
  if (file.size > MAX_BYTES) return { ok: false, message: "That photo is over 5 MB. Choose a smaller one." };

  const bytes = Buffer.from(await file.arrayBuffer());
  let webp: Buffer;
  try {
    const meta = await sharp(bytes).metadata();
    if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) {
      return { ok: false, message: "Use a JPG, PNG or WebP photo." };
    }
    webp = await sharp(bytes)
      .rotate() // respect the phone's orientation, then drop the metadata
      .resize(800, 800, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    return { ok: false, message: "That file isn't a photo we can read. Use a JPG, PNG or WebP." };
  }

  const supabase = createAdminClient();
  const path = `products/${productId}-${randomUUID()}.webp`; // new name each time, so caches never show the old photo
  const { error } = await supabase.storage
    .from("menu-photos")
    .upload(path, webp, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
  if (error) {
    console.error("photo upload failed", error.message);
    return { ok: false, message: "Couldn't upload the photo. Try again." };
  }
  const url = supabase.storage.from("menu-photos").getPublicUrl(path).data.publicUrl;
  return change(who.userId, "set_product_photo", { id: productId, image_url: url });
}
