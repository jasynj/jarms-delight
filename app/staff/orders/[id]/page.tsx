import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderActions } from "@/components/staff/order-actions";
import { StaffHeader } from "@/components/staff/staff-header";
import { formatNaira } from "@/lib/money";
import { requireStaff } from "@/lib/staff-auth";
import { ago, isOverdue, minutesSince, requestTime, STATUS_LABEL } from "@/lib/staff-orders";
import { pickupWindow } from "@/lib/pickup";
import { formatDate } from "@/lib/store-hours";
import { createAdminClient } from "@/lib/supabase/admin";
import { createStaffClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Order = {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  area_name: string | null;
  fulfillment_type: "delivery" | "pickup";
  pickup_location_name: string | null;
  pickup_address: string | null;
  place: { opens_at: string; closes_at: string } | null;
  delivery_address: string | null;
  delivery_landmark: string | null;
  scheduled_date: string | null;
  subtotal_kobo: number;
  delivery_fee_kobo: number;
  total_kobo: number;
  paystack_reference: string;
  paid_at: string | null;
  refunded_at: string | null;
  rejection_reason: string | null;
  rider_name: string | null;
  rider_phone: string | null;
  flag_reason: string | null;
  area: { zone: { name: string } | null } | null;
  items: {
    id: string;
    product_name: string;
    variant_label: string;
    quantity: number;
    line_total_kobo: number;
    note: string | null;
    toppings: { topping_name: string; quantity: number }[];
  }[];
  history: { id: string; from_status: string | null; to_status: string; note: string | null; changed_by: string | null; created_at: string }[];
};

export default function StaffOrderPage(props: PageProps<"/staff/orders/[id]">) {
  return (
    <>
      <StaffHeader active="orders" />
      <main className="mx-auto w-full max-w-[900px] flex-1 px-3 py-4">
        <Link href="/staff" className="mb-3 inline-block text-sm font-semibold text-plum">
          ← All orders
        </Link>
        <Suspense fallback={<p className="p-6 text-center text-muted">Loading order...</p>}>
          <OrderDetail params={props.params} />
        </Suspense>
      </main>
    </>
  );
}

async function OrderDetail({ params }: { params: PageProps<"/staff/orders/[id]">["params"] }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createStaffClient(); // reads checked by RLS
  const { data: o } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, customer_name, customer_phone, customer_email, area_name, fulfillment_type, pickup_location_name, pickup_address, place:pickup_locations(opens_at, closes_at), delivery_address, delivery_landmark, scheduled_date, subtotal_kobo, delivery_fee_kobo, total_kobo, paystack_reference, paid_at, refunded_at, rejection_reason, rider_name, rider_phone, flag_reason, area:delivery_areas(zone:delivery_zones(name)), items:order_items(id, product_name, variant_label, quantity, line_total_kobo, note, toppings:order_item_toppings(topping_name, quantity)), history:order_status_history(id, from_status, to_status, note, changed_by, created_at)"
    )
    .eq("id", id)
    .order("created_at", { referencedTable: "order_items" })
    .order("created_at", { referencedTable: "order_status_history", ascending: false })
    .maybeSingle<Order>();
  if (!o) notFound();

  // Who pressed each button. Staff can only read their OWN profile through
  // RLS, so names come from the server (names only, nothing else).
  const ids = [...new Set(o.history.map((h) => h.changed_by).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data } = await createAdminClient().from("staff_profiles").select("user_id, full_name").in("user_id", ids);
    data?.forEach((p) => names.set(p.user_id, p.full_name ?? "Staff"));
  }

  const now = await requestTime();
  const late = isOverdue(o, now);
  const phoneDigits = o.customer_phone.replace(/\D/g, "");
  const lagosTime = new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="space-y-3">
      <section className={`rounded-[14px] bg-white p-4 shadow-sm ${late ? "ring-2 ring-[#b00045]" : ""}`}>
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-2xl font-bold">Order #{o.order_number}</h1>
          <span className="text-xl font-bold">{formatNaira(o.total_kobo)}</span>
        </div>
        <p className="mt-1 font-semibold text-plum">{STATUS_LABEL[o.status] ?? o.status}</p>
        <p className="mt-1 text-sm text-muted">Paid {ago(minutesSince(o.paid_at, now))}</p>
        {late && <p className="mt-2 font-bold text-[#b00045]">This order has waited over 15 minutes. Please answer it.</p>}
        {o.flag_reason && (
          <p className="mt-2 rounded-[10px] bg-gold p-3 text-sm text-gold-ink">
            <strong>Needs checking:</strong> {o.flag_reason} (Paystack reference {o.paystack_reference})
          </p>
        )}
      </section>

      <OrderActions
        orderId={o.id}
        status={o.status}
        paymentStatus={o.payment_status}
        isOwner={staff.role === "owner"}
        reference={o.paystack_reference}
        pickup={o.fulfillment_type === "pickup"}
      />

      {o.fulfillment_type === "pickup" ? (
        <section className="rounded-[14px] bg-white p-4 shadow-sm">
          <h2 className="font-bold">PICKUP (customer collects, no rider)</h2>
          <p className="mt-2 font-semibold">
            {o.scheduled_date ? `On ${formatDate(o.scheduled_date)}` : "Day not set"}
            {o.place &&
              `, ${pickupWindow({ opensAt: o.place.opens_at.slice(0, 5), closesAt: o.place.closes_at.slice(0, 5) })}`}
          </p>
          <p className="mt-1">{o.pickup_location_name}</p>
          {o.pickup_address && <p className="mt-1 text-sm text-muted">{o.pickup_address}</p>}
        </section>
      ) : (
      <section className="rounded-[14px] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Delivery</h2>
        <p className="mt-2 font-semibold">
          {o.scheduled_date ? `For ${formatDate(o.scheduled_date)}` : "As soon as possible"}
        </p>
        <p className="mt-1">
          {o.area_name}
          {o.area?.zone?.name ? ` (${o.area.zone.name})` : ""}
        </p>
        <p className="mt-1">{o.delivery_address}</p>
        {o.delivery_landmark && <p className="mt-1 text-sm text-muted">Landmark: {o.delivery_landmark}</p>}
        {o.rider_name && (
          <p className="mt-2 text-sm">
            Rider: {o.rider_name}, {o.rider_phone}
          </p>
        )}
      </section>
      )}

      <section className="rounded-[14px] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Customer</h2>
        <p className="mt-2">{o.customer_name}</p>
        <p className="mt-1 text-sm text-muted">{o.customer_email}</p>
        <div className="mt-3 flex gap-2">
          <a href={`tel:${o.customer_phone}`} className="flex-1 rounded-full border border-line py-2.5 text-center font-semibold">
            Call {o.customer_phone}
          </a>
          <a
            href={`https://wa.me/${phoneDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#1f7a4d] px-4 py-2.5 font-semibold text-white"
          >
            WhatsApp
          </a>
        </div>
      </section>

      <section className="rounded-[14px] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Items</h2>
        <ul className="mt-2 divide-y divide-line">
          {o.items.map((it) => (
            <li key={it.id} className="py-2.5">
              <div className="flex justify-between gap-3">
                <span className="text-lg font-semibold">
                  {it.quantity} × {it.product_name} {it.variant_label}
                </span>
                <span>{formatNaira(it.line_total_kobo)}</span>
              </div>
              {it.toppings.length > 0 && (
                <p className="text-sm">
                  + {it.toppings.map((t) => `${t.quantity} ${t.topping_name}`).join(", ")} on each
                </p>
              )}
              {it.note && <p className="mt-1 rounded-[8px] bg-gold px-2 py-1 text-sm text-gold-ink">Note: {it.note}</p>}
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-line pt-2 text-sm">
          <div className="flex justify-between">
            <dt>Items</dt>
            <dd>{formatNaira(o.subtotal_kobo)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>{o.fulfillment_type === "pickup" ? "Pickup" : "Delivery"}</dt>
            <dd>{o.fulfillment_type === "pickup" ? "Free" : formatNaira(o.delivery_fee_kobo)}</dd>
          </div>
          <div className="flex justify-between font-bold">
            <dt>Total paid</dt>
            <dd>{formatNaira(o.total_kobo)}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-[14px] bg-white p-4 shadow-sm">
        <h2 className="font-bold">History</h2>
        <ol className="mt-2 space-y-2 text-sm">
          {o.history.map((h) => (
            <li key={h.id}>
              <span className="text-muted">{lagosTime.format(new Date(h.created_at))}</span>
              <br />
              {h.note ?? STATUS_LABEL[h.to_status] ?? h.to_status}
              {h.changed_by && ` (by ${names.get(h.changed_by) ?? "staff"})`}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
