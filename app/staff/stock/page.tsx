import { Suspense } from "react";
import { StaffHeader } from "@/components/staff/staff-header";
import { StockToggle } from "@/components/staff/stock-toggle";
import { requireStaff } from "@/lib/staff-auth";
import { createStaffClient } from "@/lib/supabase/server";

/*
 * "Sold out" switches for every size and topping. Staff can ONLY flip
 * in stock / sold out here. Prices, names, sizes and photos are changed by
 * the owner on the Menu page (/staff/menu).
 */
export default function StockPage() {
  return (
    <>
      <StaffHeader active="stock" />
      <main className="mx-auto w-full max-w-[900px] flex-1 px-3 py-4">
        <h1 className="text-xl font-bold">Sold out today?</h1>
        <p className="mt-1 text-sm text-muted">
          Turn something off and customers see &quot;Sold out&quot; straight away and can&apos;t pay for it.
        </p>
        <Suspense fallback={<p className="p-6 text-center text-muted">Loading...</p>}>
          <StockList />
        </Suspense>
      </main>
    </>
  );
}

async function StockList() {
  await requireStaff();
  const supabase = await createStaffClient();
  const [products, toppings] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, sort_order, variants:product_variants(id, label, is_available, is_active, sort_order)")
      .eq("is_active", true)
      .order("sort_order")
      .order("sort_order", { referencedTable: "product_variants" }),
    supabase.from("toppings").select("id, name, is_available").eq("is_active", true).order("sort_order"),
  ]);

  return (
    <div className="mt-4 space-y-3">
      {(products.data ?? []).map((p) => (
        <section key={p.id} className="rounded-[14px] bg-white p-4 shadow-sm">
          <h2 className="font-bold">{p.name}</h2>
          <ul className="mt-1 divide-y divide-line">
            {p.variants
              .filter((v) => v.is_active)
              .map((v) => (
                <li key={v.id}>
                  <StockToggle kind="size" id={v.id} label={v.label} available={v.is_available} />
                </li>
              ))}
          </ul>
        </section>
      ))}
      <section className="rounded-[14px] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Parfait toppings</h2>
        <ul className="mt-1 divide-y divide-line">
          {(toppings.data ?? []).map((t) => (
            <li key={t.id}>
              <StockToggle kind="topping" id={t.id} label={t.name} available={t.is_available} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
