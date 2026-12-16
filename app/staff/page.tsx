import Link from "next/link";
import { Suspense } from "react";
import { LiveAlerts } from "@/components/staff/live-alerts";
import { OrderTicket, type TicketOrder } from "@/components/staff/order-ticket";
import { statusPill, type PillTone } from "@/components/staff/pill";
import { StaffShell } from "@/components/staff/staff-shell";
import { requireStaff } from "@/lib/staff-auth";
import { isOverdue, minutesSince, waited, OVERDUE_MINUTES, requestTime, TABS, type Tab } from "@/lib/staff-orders";
import { formatDate } from "@/lib/store-hours";
import { createStaffClient } from "@/lib/supabase/server";

type Row = {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  customer_name: string;
  customer_phone: string;
  area_name: string | null;
  fulfillment_type: "delivery" | "pickup";
  pickup_location_name: string | null;
  scheduled_date: string | null;
  total_kobo: number;
  paid_at: string | null;
  flag_reason: string | null;
  paystack_reference: string;
  items: {
    id: string;
    product_name: string;
    variant_label: string;
    quantity: number;
    note: string | null;
    toppings: { topping_name: string; quantity: number }[];
  }[];
};

// The tickets show what to make, so the list reads the items too (still
// through the staff login, so RLS decides what is visible).
const COLUMNS =
  "id, order_number, status, payment_status, customer_name, customer_phone, area_name, fulfillment_type, pickup_location_name, scheduled_date, total_kobo, paid_at, flag_reason, paystack_reference, items:order_items(id, product_name, variant_label, quantity, note, toppings:order_item_toppings(topping_name, quantity))";

/*
 * The orders list. Everything that touches order data is inside <Suspense>,
 * which makes it render fresh on every request: order data is never baked
 * into a static or cached page. The proxy also sends "no-store".
 */
export default function StaffOrdersPage(props: PageProps<"/staff">) {
  return (
    <StaffShell active="orders" title="Orders">
      <Suspense fallback={<p className="p-6 text-center text-muted">Loading orders...</p>}>
        <Orders searchParams={props.searchParams} />
      </Suspense>
    </StaffShell>
  );
}

/** "Saturday 20 December" -> "Sat 20 Dec" for the small pill. */
function shortDate(ymd: string): string {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function toTicket(o: Row, now: number): TicketOrder {
  const late = isOverdue(o, now);
  const wait = waited(minutesSince(o.paid_at, now));
  let pill: { tone: PillTone; text: string };
  if (o.status === "paid") {
    pill = late
      ? { tone: "late", text: wait }
      : o.scheduled_date
        ? { tone: "date", text: shortDate(o.scheduled_date) }
        : { tone: "new", text: wait };
  } else {
    pill = statusPill(o.status, o.payment_status);
  }
  const pickup = o.fulfillment_type === "pickup";
  // The date pill already says when for a new scheduled order; elsewhere say it in words.
  const note = o.scheduled_date
    ? o.status === "paid" && !late
      ? null
      : `${pickup ? "Pickup" : "For"} ${formatDate(o.scheduled_date)}`
    : null;
  return {
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    paymentStatus: o.payment_status,
    customerName: o.customer_name,
    customerPhone: o.customer_phone,
    where: pickup ? `Pickup at ${o.pickup_location_name ?? "our shop"}` : (o.area_name ?? "No area"),
    pickup,
    totalKobo: o.total_kobo,
    reference: o.paystack_reference,
    late,
    pill,
    note,
    flag: o.flag_reason,
    items: o.items.map((it) => ({
      id: it.id,
      quantity: it.quantity,
      name: `${it.product_name} ${it.variant_label}`,
      toppings: it.toppings.length
        ? it.toppings.map((t) => (t.quantity > 1 ? `${t.quantity} ${t.topping_name}` : t.topping_name)).join(", ")
        : null,
      note: it.note,
    })),
  };
}

async function Orders({ searchParams }: { searchParams: PageProps<"/staff">["searchParams"] }) {
  const staff = await requireStaff();
  const q = await searchParams;
  const tab: Tab = q.tab === "active" || q.tab === "done" ? q.tab : "new";

  // Reads go through the staff member's own login, so Row Level Security
  // (private.is_staff()) decides what they can see.
  const supabase = await createStaffClient();
  const now = await requestTime();
  const since = new Date(now - 3 * 86400000).toISOString(); // "Done" shows the last 3 days

  const [newQ, activeQ, doneQ, flaggedQ] = await Promise.all([
    supabase
      .from("orders")
      .select(COLUMNS)
      .eq("status", "paid")
      .order("paid_at", { ascending: false })
      .order("created_at", { referencedTable: "order_items" })
      .limit(100)
      .overrideTypes<Row[], { merge: false }>(),
    supabase
      .from("orders")
      .select(COLUMNS)
      .in("status", TABS.active.statuses)
      .order("paid_at", { ascending: false })
      .order("created_at", { referencedTable: "order_items" })
      .limit(100)
      .overrideTypes<Row[], { merge: false }>(),
    supabase
      .from("orders")
      .select(COLUMNS)
      .in("status", TABS.done.statuses)
      .gte("updated_at", since)
      .order("updated_at", { ascending: false })
      .order("created_at", { referencedTable: "order_items" })
      .limit(100)
      .overrideTypes<Row[], { merge: false }>(),
    // Payment warnings on orders that have no ticket in New/In progress:
    // amount didn't match (unpaid), or a payment arrived after a refund.
    // Paid orders show their warning on the ticket itself.
    supabase
      .from("orders")
      .select("id, order_number, flag_reason")
      .not("flag_reason", "is", null)
      .neq("payment_status", "paid")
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
      <nav className="border-b border-line bg-white" aria-label="Order lists">
        <div className="mx-auto flex w-full max-w-[1200px] gap-6 px-4 text-[15px] font-semibold lg:px-6">
          {(Object.keys(TABS) as Tab[]).map((t) => {
            const on = t === tab;
            const count = lists[t].length;
            return (
              <Link
                key={t}
                href={t === "new" ? "/staff" : `/staff?tab=${t}`}
                aria-current={on ? "page" : undefined}
                className={`flex items-center gap-1.5 py-3 ${on ? "text-ink shadow-[inset_0_-3px_0_var(--color-brand)]" : "text-muted"}`}
              >
                {TABS[t].label}
                {t !== "done" && count > 0 && (
                  <span
                    className={`rounded-full px-1.5 text-xs leading-5 font-bold text-white ${t === "new" ? "bg-brand" : "bg-muted"}`}
                  >
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-3 py-4 lg:px-6">
        <LiveAlerts waiting={lists.new.length} overdue={overdue} />

        {overdue > 0 && (
          <div role="alert" className="mb-3 rounded-[16px] bg-[#b00045] px-4 py-3 text-white">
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
            className="mb-3 block rounded-[16px] bg-gold px-4 py-3 text-gold-ink"
          >
            <p className="font-bold">Order #{o.order_number}: payment needs checking</p>
            <p className="text-sm">{o.flag_reason}</p>
          </Link>
        ))}

        {rows.length === 0 ? (
          <p className="rounded-[16px] bg-white p-8 text-center text-muted">
            {tab === "new"
              ? "No new orders right now."
              : tab === "active"
                ? "Nothing in progress."
                : "No finished orders in the last 3 days."}
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((o) => (
              <li key={o.id} className="flex min-w-0">
                <OrderTicket order={toTicket(o, now)} isOwner={staff.role === "owner"} done={tab === "done"} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
