-- (Copy of the migration applied in Supabase.)

-- 1) Opening hours (Africa/Lagos time). Owner edits later from the dashboard.
create table public.store_hours (
  day_of_week smallint primary key check (day_of_week between 0 and 6), -- 0 = Sunday
  is_open boolean not null default true,
  opens_at time,
  closes_at time,
  check (not is_open or (opens_at is not null and closes_at is not null and opens_at < closes_at))
);
alter table public.store_hours enable row level security;
create policy "Anyone can read store hours" on public.store_hours for select to anon, authenticated using (true);
insert into public.store_hours (day_of_week, is_open, opens_at, closes_at) values
  (0, false, null, null),
  (1, true, '10:00', '17:00'), (2, true, '10:00', '17:00'), (3, true, '10:00', '17:00'),
  (4, true, '10:00', '17:00'), (5, true, '10:00', '17:00'), (6, true, '10:00', '17:00');

-- 2) Paystack webhook log: one row per event, so a repeated webhook does nothing the second time.
create table public.paystack_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,           -- e.g. "charge.success:<reference>"
  event_type text not null,
  reference text,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
alter table public.paystack_events enable row level security;  -- no policies: server only
create policy "Staff can read paystack events" on public.paystack_events
  for select to authenticated using ((select private.is_staff()));

-- 3) Orders: a superseded unpaid attempt is "cancelled"; late/odd payments get flagged for staff.
alter table public.orders drop constraint orders_status_check;
alter table public.orders add constraint orders_status_check check (status = any (array[
  'pending_payment','paid','accepted','preparing','out_for_delivery','ready_for_pickup',
  'delivered','collected','rejected','expired','cancelled']));
alter table public.orders add column flag_reason text;  -- e.g. "Paid after the order expired"

-- 4) Order items: unit price now = size price + toppings for ONE item. Keep the size price too.
alter table public.order_items add column variant_price_kobo integer not null check (variant_price_kobo > 0);
