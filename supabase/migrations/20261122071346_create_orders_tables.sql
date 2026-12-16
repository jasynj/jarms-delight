create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  tracking_token uuid not null unique default gen_random_uuid(),
  status text not null default 'pending_payment' check (status in (
    'pending_payment','paid','accepted','preparing','out_for_delivery',
    'ready_for_pickup','delivered','collected','rejected','expired')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','refunded')),
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null,
  fulfillment_type text not null check (fulfillment_type in ('delivery','pickup')),
  area_id uuid references public.delivery_areas(id) on delete restrict,
  area_name text,
  delivery_address text,
  delivery_landmark text,
  pickup_location_id uuid references public.pickup_locations(id) on delete restrict,
  pickup_location_name text,
  scheduled_date date,
  subtotal_kobo integer not null check (subtotal_kobo >= 0),
  delivery_fee_kobo integer not null default 0 check (delivery_fee_kobo >= 0),
  total_kobo integer not null check (total_kobo >= 0),
  eta_at timestamptz,
  rejection_reason text,
  rider_name text,
  rider_phone text,
  paystack_reference text not null unique,
  paid_at timestamptz,
  refunded_at timestamptz,
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_total_matches check (total_kobo = subtotal_kobo + delivery_fee_kobo),
  constraint orders_fulfillment_fields check (
    (fulfillment_type = 'delivery'
      and area_id is not null and delivery_address is not null and pickup_location_id is null)
    or
    (fulfillment_type = 'pickup'
      and pickup_location_id is not null and area_id is null and delivery_fee_kobo = 0)
  ),
  constraint orders_rejected_needs_reason check (status <> 'rejected' or rejection_reason is not null)
);
create index orders_status_created_idx on public.orders (status, created_at desc);
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  product_name text not null,
  variant_label text not null,
  unit_price_kobo integer not null check (unit_price_kobo > 0),
  quantity integer not null check (quantity > 0),
  line_total_kobo integer not null,
  created_at timestamptz not null default now(),
  constraint order_items_line_total_matches check (line_total_kobo = unit_price_kobo * quantity)
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_variant_id_idx on public.order_items (variant_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  from_status text,
  to_status text not null,
  changed_by uuid references auth.users(id) on delete restrict,
  note text,
  created_at timestamptz not null default now()
);
create index order_status_history_order_id_idx on public.order_status_history (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
