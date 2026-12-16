import Link from "next/link";
import { Suspense } from "react";
import { LiveAlerts } from "@/components/staff/live-alerts";
import { StaffHeader } from "@/components/staff/staff-header";
import { formatNaira } from "@/lib/money";
import { requireStaff } from "@/lib/staff-auth";
import { ago, isOverdue, minutesSince, OVERDUE_MINUTES, requestTime, TABS, type Tab } from "@/lib/staff-orders";
import { formatDate } from "@/lib/store-hours";
import { createStaffClient } from "@/lib/supabase/server";

type Row = {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  customer_name: string;
  area_name: string | null;
  fulfillment_type: "delivery" | "pickup";
  pickup_location_name: string | null;
  scheduled_date: string | null;
  total_kobo: number;
  paid_at: string | null;
  flag_reason: string | null;
};

const COLUMNS =
  "id, order_number, status, payment_status, customer_name, area_name, fulfillment_type, pickup_location_name, scheduled_date, total_kobo, paid_at, flag_reason";

/*
 * The orders list. Everything that touches order data is inside <Suspense>,
 * which makes it render fresh on every request: order data is never baked
 * into a static or cached page. The proxy also sends "no-store".
 */
export default function StaffOrdersPage(props: PageProps<"/staff">) {
  return (
    <>
      <StaffHeader active="orders" />
      <main className="mx-auto w-full max-w-[900px] flex-1 px-3 py-4">
        <Suspense fallback={<p className="p-6 text-center text-muted">Loading orders...</p>}>
          <Orders searchParams={props.searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function Orders({ searchParams }: { searchParams: PageProps<"/staff">["searchParams"] }) {
  await requireStaff();
  const q = await searchParams;
  const tab: Tab = q.tab === "active" || q.tab === "done" ? q.tab : "new";

  // Reads go through the staff member's own login, so Row Level Security
  // (private.is_staff()) decides what they can see.
  const supabase = await createStaffClient();
  const now = await requestTime();
  const since = new Date(now - 3 * 86400000).toISOString(); // "Done" shows the last 3 days

  const [newQ, activeQ, doneQ, flaggedQ] = await Promise.all([
    supabase.from("orders").select(COLUMNS).eq("status", "paid").order("paid_at", { ascending: false }).limit(100),
    supabase
      .from("orders")
      .select(COLUMNS)
      .in("status", TABS.active.statuses)
      .order("paid_at", { ascending: false })
      .limit(100),
    supabase
      .from("orders")
      .select(COLUMNS)
      .in("status", TABS.done.statuses)
      .gte("updated_at", since)
      .order("updated_at", { ascending: false })
      .limit(100),
    // Payments that need a human: amount didn't match what we charged.
    supabase
      .from("orders")
      .select(COLUMNS)
      .not("flag_reason", "is", null)
      .neq("payment_status", "paid")
      .neq("payment_status", "refunded")
      .limit(20),
  ]);
  if (newQ.error || activeQ.error || doneQ.error) {
    return <p className="p-6 text-center">Couldn&apos;t load orders. Pull down to refresh.</p>;
  }

  const lists: Record<Tab, Row[]> = { new: newQ.data, active: activeQ.data, done: doneQ.data };
  // Unanswered for 15+ minutes go first (longest waiting at the very top),
  // then everything else newest first.
  lists.new = [
    ...lists.new.filter((o) => isOverdue(o, now)).sort((a, b) => (a.paid_at ?? "").localeCompare(b.paid_at ?? "")),
    ...lists.new.filter((o) => !isOverdue(o, now)),
  ];
  const overdue = lists.new.filter((o) => isOverdue(o, now)).length;
  const rows = lists[tab];

  return (
    <>
      <LiveAlerts waiting={lists.new.length} overdue={overdue} />

      {overdue > 0 && (
        <div role="alert" className="mb-3 rounded-[14px] bg-[#b00045] p-4 text-white">
          <p className="font-bold">
            {overdue} order{overdue === 1 ? " has" : "s have"} waited over {OVERDUE_MINUTES} minutes
          </p>
          <p className="text-sm text-white/90">Please accept or reject {overdue === 1 ? "it" : "them"} now.</p>
        </div>
      )}

      {(flaggedQ.data ?? []).map((o) => (
        <Link
          key={o.id}
          href={`/staff/orders/${o.id}`}
          className="mb-3 block rounded-[14px] bg-gold p-4 text-gold-ink"
        >
          <p className="font-bold">Order #{o.order_number}: payment needs checking</p>
          <p className="text-sm">{o.flag_reason}</p>
        </Link>
      ))}

      <nav className="mb-3 grid grid-cols-3 gap-1 rounded-full bg-white p-1 shadow-sm" aria-label="Order lists">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link
            key={t}
            href={t === "new" ? "/staff" : `/staff?tab=${t}`}
            aria-current={t === tab ? "page" : undefined}
            className={`rounded-full py-2.5 text-center text-sm font-semibold ${
              t === tab ? "bg-plum text-white" : "text-ink"
            }`}
          >
            {TABS[t].label} ({lists[t].length})
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="rounded-[14px] bg-white p-8 text-center text-muted">
          {tab === "new" ? "No new orders right now." : tab === "active" ? "Nothing in progress." : "No finished orders in the last 3 days."}
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((o) => {
            const late = isOverdue(o, now);
            return (
              <li key={o.id}>
                <Link
                  href={`/staff/orders/${o.id}`}
                  className={`block rounded-[14px] bg-white p-4 shadow-sm ${late ? "ring-2 ring-[#b00045]" : ""}`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-bold">#{o.order_number}</span>
                    <span className="font-semibold">{formatNaira(o.total_kobo)}</span>
                  </div>
                  <p className="mt-0.5">
                    {o.customer_name} ·{" "}
                    {o.fulfillment_type === "pickup" ? (
                      <strong>PICKUP at {o.pickup_location_name}</strong>
                    ) : (
                      (o.area_name ?? "No area")
                    )}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {o.scheduled_date
                      ? `${o.fulfillment_type === "pickup" ? "Pickup" : "For"} ${formatDate(o.scheduled_date)}`
                      : "As soon as possible"}{" "}
                    · paid{" "}
                    {ago(minutesSince(o.paid_at, now))}
                  </p>
                  {late && <p className="mt-1 text-sm font-bold text-[#b00045]">Waiting too long: please answer</p>}
                  {o.status === "rejected" && (
                    <p className="mt-1 text-sm font-semibold text-brand-dark">
                      Rejected · {o.payment_status === "refunded" ? "refunded" : "NOT refunded yet"}
                    </p>
                  )}
                  {o.status === "out_for_delivery" && <p className="mt-1 text-sm font-semibold">Out for delivery</p>}
                  {o.status === "ready_for_pickup" && <p className="mt-1 text-sm font-semibold">Ready for pickup</p>}
                  {o.flag_reason && <p className="mt-1 text-sm font-semibold text-gold-ink">Note: {o.flag_reason}</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
