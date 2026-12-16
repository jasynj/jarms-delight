import { Suspense } from "react";
import { MenuEditor, type EditorProduct, type EditorTopping, type LogRow } from "@/components/staff/menu-editor";
import { StaffHeader } from "@/components/staff/staff-header";
import { requireStaff } from "@/lib/staff-auth";
import { createStaffClient } from "@/lib/supabase/server";

/*
 * Owner-only: add products and sizes, change prices, photos, hide/show.
 * Reading goes through the staff login (RLS). Every SAVE goes through the
 * owner-only Server Functions in ./actions.ts, which check the role again,
 * so hiding this page from staff is tidiness, not the protection.
 */
export default function MenuAdminPage() {
  return (
    <>
      <StaffHeader active="menu" />
      <main className="mx-auto w-full max-w-[900px] flex-1 px-3 py-4">
        <h1 className="text-xl font-bold">Menu and prices</h1>
        <Suspense fallback={<p className="p-6 text-center text-muted">Loading...</p>}>
          <MenuData />
        </Suspense>
      </main>
    </>
  );
}

async function MenuData() {
  const staff = await requireStaff();
  if (staff.role !== "owner") {
    return (
      <p className="mt-4 rounded-[14px] bg-white p-6 text-center shadow-sm">
        Only the owner can change the menu and prices. To mark something sold out, use the Sold out tab.
      </p>
    );
  }

  const supabase = await createStaffClient();
  const [products, toppings, log] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, category, description, image_url, is_active, allows_toppings, sort_order, variants:product_variants(id, label, price_kobo, is_active, is_available, slug, sort_order)"
      )
      .order("sort_order")
      .order("sort_order", { referencedTable: "product_variants" }),
    supabase.from("toppings").select("id, name, price_kobo, is_active, is_available").order("sort_order"),
    supabase
      .from("menu_change_log")
      .select("id, entity_name, field, old_value, new_value, created_at")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);
  if (products.error || toppings.error) {
    return <p className="p-6 text-center">Couldn&apos;t load the menu. Refresh the page.</p>;
  }

  return (
    <MenuEditor
      products={(products.data ?? []) as EditorProduct[]}
      toppings={(toppings.data ?? []) as EditorTopping[]}
      log={(log.data ?? []) as LogRow[]}
    />
  );
}
