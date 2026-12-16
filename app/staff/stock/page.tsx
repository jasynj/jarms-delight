import { Suspense } from "react";
import { StaffShell } from "@/components/staff/staff-shell";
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
    <StaffShell active="stock" title="Sold out">
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-3 py-4 lg:px-6">
        <p className="text-sm text-muted">
          Turn something off and customers see &quot;Sold out&quot; straight away and can&apos;t pay for it.
        </p>
        <Suspense fallback={<p className="p-6 text-center text-muted">Loading...</p>}>
          <StockList />
        </Suspense>
      </main>
    </StaffShell>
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
    <div className="mt-3 grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
      {(products.data ?? []).map((p) => (
        <section key={p.id} className="rounded-[16px] bg-white px-4 pt-3.5 pb-1.5 shadow-[0_1px_3px_rgba(43,32,36,0.1)]">
          <h2 className="font-bold">{p.name}</h2>
          <ul className="mt-2 divide-y divide-line border-t-2 border-dashed border-line">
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
      <section className="rounded-[16px] bg-white px-4 pt-3.5 pb-1.5 shadow-[0_1px_3px_rgba(43,32,36,0.1)]">
        <h2 className="font-bold">Parfait toppings</h2>
        <ul className="mt-2 divide-y divide-line border-t-2 border-dashed border-line">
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
