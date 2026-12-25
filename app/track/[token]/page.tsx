import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ClearCartOnPaid } from "@/components/clear-cart-on-paid";
import { confirmPayment } from "@/lib/confirm-payment";
import { formatNaira } from "@/lib/money";
import { emailFrom, maskEmail } from "@/lib/order-email";
import { pickupWindow } from "@/lib/pickup";
import { formatDate } from "@/lib/store-hours";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Order tracking: /track/<tracking_token>.
 *
 * - The token is a long random id (not the order number), so nobody can
 *   guess someone else's link. Whoever has the link can see the order, so we
 *   show only what the customer needs: no phone, email or street address.
 * - Read with the secret-key client on the server, because orders are not
 *   public in the database (RLS). The browser never queries orders itself.
 * - noindex + no-referrer: keep these links out of Google and out of other
 *   sites' logs when someone taps a link on this page.
 */
export const metadata: Metadata = {
  title: "Your order | Jarms Delight",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function TrackPage({ params, searchParams }: PageProps<"/track/[token]">) {
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-[760px] px-3 py-section min-[481px]:px-4">
        <Suspense fallback={<p className="text-center text-muted">Loading your order...</p>}>
          <OrderDetails params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Order = {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  rider_name: string | null;
  rider_phone: string | null;
  paystack_reference: string;
  area_name: string | null;
  fulfillment_type: "delivery" | "pickup";
  pickup_location_name: string | null;
  pickup_address: string | null;
  place: { opens_at: string; closes_at: string } | null;
  scheduled_date: string | null;
  subtotal_kobo: number;
  delivery_fee_kobo: number;
  total_kobo: number;
  rejection_reason: string | null;
  expires_at: string;
  created_at: string;
  customer_email: string;
  confirmation_email_sent_at: string | null;
  items: {
    id: string;
    product_name: string;
    variant_label: string;
    unit_price_kobo: number;
    quantity: number;
    line_total_kobo: number;
    note: string | null;
    toppings: { topping_name: string; quantity: number; unit_price_kobo: number }[];
  }[];
};

async function loadOrder(token: string) {
  const { data } = await createAdminClient()
    .from("orders")
    .select(
      "id, order_number, status, payment_status, paystack_reference, area_name, fulfillment_type, pickup_location_name, pickup_address, place:pickup_locations(opens_at, closes_at), scheduled_date, subtotal_kobo, delivery_fee_kobo, total_kobo, rejection_reason, rider_name, rider_phone, expires_at, created_at, customer_email, confirmation_email_sent_at, items:order_items(id, product_name, variant_label, unit_price_kobo, quantity, line_total_kobo, note, toppings:order_item_toppings(topping_name, quantity, unit_price_kobo))"
    )
    .eq("tracking_token", token)
    .order("created_at", { referencedTable: "order_items" })
    .maybeSingle<Order>();
  return data;
}

async function OrderDetails({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;
  if (!UUID.test(token)) notFound();

  let order = await loadOrder(token);
  if (!order) notFound();

  // Still waiting for payment? Ask Paystack once more. This covers a customer
  // who paid but whose browser never made it back to our callback.
  if (order.status === "pending_payment") {
    const r = await confirmPayment(order.paystack_reference, "callback");
    if (r.state === "paid") order = (await loadOrder(token)) ?? order;
  }

  const paid = order.payment_status === "paid";
  const expired =
    order.status === "expired" || (order.status === "pending_payment" && new Date(order.expires_at) < new Date());
  const status = expired ? "expired" : order.status;

  return (
    <>
      {paid && <ClearCartOnPaid />}

      {paid && query.paid === "1" && (
        <div role="status" className="mb-6 rounded-[14px] bg-[#e8f6ee] p-4 text-[#1d5e3a]">
          <p className="font-bold">Payment received. Thank you!</p>
          <p className="mt-1 text-sm">
            {order.confirmation_email_sent_at || emailFrom() ? (
              <>
                We&apos;ve emailed your order number and tracking link to {maskEmail(order.customer_email)}.{" "}
              </>
            ) : (
              <>Paystack has emailed your receipt. </>
            )}
            Save your order number <strong>#{order.order_number}</strong>. You can track it any time at{" "}
            <Link href="/track" className="font-semibold underline">
              Track my order
            </Link>{" "}
            with your phone number.
          </p>
        </div>
      )}

      {query.checking === "1" && !paid && (
        <div role="status" className="mb-6 rounded-[14px] bg-gold p-4 text-gold-ink">
          <p className="font-bold">Checking your payment with Paystack</p>
          <p className="mt-1 text-sm">Please don&apos;t pay again. Tap Refresh status in a minute.</p>
        </div>
      )}

      <h1 className="text-[28px] font-bold min-[481px]:text-[34px]">Order #{order.order_number}</h1>
      {order.fulfillment_type === "pickup" ? (
        <div className="mt-4 rounded-[14px] border border-line p-4">
          <p className="font-bold">Pickup at {order.pickup_location_name}</p>
          {order.pickup_address && <p className="mt-0.5">{order.pickup_address}</p>}
          {order.scheduled_date && (
            <p className="mt-1 font-semibold">
              {formatDate(order.scheduled_date)}
              {order.place && `, ${pickupWindow({ opensAt: order.place.opens_at.slice(0, 5), closesAt: order.place.closes_at.slice(0, 5) })}`}{" "}
              <span className="font-normal text-muted">(Lagos time)</span>
            </p>
          )}
          <p className="mt-2 text-sm text-muted">
            Can&apos;t make it at that time? Message us on WhatsApp and we&apos;ll sort it out.
          </p>
        </div>
      ) : (
        <p className="mt-1 text-muted">
          {order.scheduled_date ? `Delivery on ${formatDate(order.scheduled_date)}` : "Delivery as soon as possible"}
          {order.area_name && ` to ${order.area_name}`}
        </p>
      )}

      <StatusBox
        pickup={order.fulfillment_type === "pickup"}
        status={status}
        rejectionReason={order.rejection_reason}
        refunded={order.payment_status === "refunded"}
        rider={order.rider_name ? `${order.rider_name}${order.rider_phone ? `, ${order.rider_phone}` : ""}` : null}
      />

      <h2 className="mb-4 mt-section text-lg font-bold">Your items</h2>
      <ul className="divide-y divide-line border-y border-line">
        {order.items.map((it) => (
          <li key={it.id} className="py-3">
            <div className="flex justify-between gap-3">
              <span className="font-semibold">
                {it.quantity} × {it.product_name} {it.variant_label}
              </span>
              <span className="whitespace-nowrap font-semibold">{formatNaira(it.line_total_kobo)}</span>
            </div>
            {it.toppings.length > 0 && (
              <p className="text-sm text-muted">
                With {it.toppings.map((t) => `${t.quantity} ${t.topping_name}`).join(", ")} on each
              </p>
            )}
            {it.note && <p className="break-words text-sm italic text-muted">Note: {it.note}</p>}
          </li>
        ))}
      </ul>

      <dl className="mt-4 space-y-1">
        <Row label="Subtotal" value={formatNaira(order.subtotal_kobo)} />
        <Row
          label={order.fulfillment_type === "pickup" ? "Pickup" : "Delivery"}
          value={order.fulfillment_type === "pickup" ? "Free" : formatNaira(order.delivery_fee_kobo)}
        />
        <Row label={paid ? "Total paid" : "Total"} value={formatNaira(order.total_kobo)} bold />
      </dl>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href={`/track/${token}`}
          className="inline-flex h-11 items-center rounded-full border border-line px-5 font-semibold hover:border-brand"
        >
          Refresh status
        </Link>
        <a
          href={`https://wa.me/2349086219969?text=${encodeURIComponent(`Hello Jarms Delight, I have a question about order #${order.order_number}.`)}`}
          className="inline-flex h-11 items-center rounded-full bg-[#1f8f4e] px-5 font-semibold text-white hover:bg-[#187540]"
        >
          Questions? Chat on WhatsApp
        </a>
      </div>
    </>
  );
}

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "text-lg font-bold" : "text-muted"}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

const STEPS = [
  { key: "paid", label: "Paid" },
  { key: "accepted", label: "Accepted by the kitchen" },
  { key: "preparing", label: "Being made" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
];
const PICKUP_STEPS = [
  { key: "paid", label: "Paid" },
  { key: "accepted", label: "Accepted by the kitchen" },
  { key: "preparing", label: "Being made" },
  { key: "ready_for_pickup", label: "Ready for pickup" },
  { key: "collected", label: "Collected" },
];

function StatusBox({
  pickup,
  status,
  rejectionReason,
  refunded,
  rider,
}: {
  pickup: boolean;
  status: string;
  rejectionReason: string | null;
  refunded: boolean;
  rider: string | null;
}) {
  if (status === "pending_payment") {
    return (
      <Notice tone="wait" title="Waiting for payment">
        We haven&apos;t received your payment yet. If you just paid, wait a moment and tap Refresh status.
      </Notice>
    );
  }
  if (status === "expired" || status === "cancelled") {
    return (
      <Notice tone="bad" title="This order wasn't paid">
        No money was taken for this order. Your cart is still saved:{" "}
        <Link href="/checkout" className="font-semibold underline">
          go back to checkout
        </Link>{" "}
        to try again.
      </Notice>
    );
  }
  if (status === "rejected") {
    return (
      <Notice tone="bad" title="Sorry, we couldn't take this order">
        {rejectionReason ?? "We're unable to make it this time."}{" "}
        {refunded
          ? "We have refunded your payment in full. Banks can take a few days to show it."
          : "We will refund your payment in full."}{" "}
        Chat with us on WhatsApp if you have questions.
      </Notice>
    );
  }

  const steps = pickup ? PICKUP_STEPS : STEPS;
  const current = steps.findIndex((s) => s.key === status);
  return (
    <ol className="mt-6 space-y-0" aria-label="Order progress">
      {steps.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s.key} className="flex items-center gap-3 py-1.5">
            <span
              aria-hidden
              className={`flex size-7 flex-none items-center justify-center rounded-full text-sm font-bold ${
                done ? "bg-brand text-white" : "border-2 border-line text-muted"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={done ? "font-semibold" : "text-muted"}>
              {s.label}
              {i === current && <span className="sr-only"> (current step)</span>}
              {s.key === "out_for_delivery" && i === current && rider && (
                <span className="block text-sm font-normal text-muted">Rider: {rider}</span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Notice({ tone, title, children }: { tone: "wait" | "bad"; title: string; children: React.ReactNode }) {
  const color = tone === "wait" ? "bg-gold text-gold-ink" : "bg-[#fff1f8] text-brand-dark";
  return (
    <div className={`mt-6 rounded-[14px] p-4 ${color}`}>
      <p className="font-bold">{title}</p>
      <p className="mt-1 text-sm">{children}</p>
    </div>
  );
}
