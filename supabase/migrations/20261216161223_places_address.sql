-- Google address search at checkout (decided 2026-12-16). Additive only.
-- The browser only ever sends a Google place id. Coordinates come from
-- place_details_cache, which only our server fills (from Google, via
-- /api/places/details). create_order copies them onto the order, so a
-- customer can't send fake coordinates. Delivery fees still come from the
-- delivery area; the coordinates are for a later delivery quote.

alter table public.orders
  add column if not exists delivery_place_id text,
  add column if not exists delivery_lat numeric(9,6),
  add column if not exists delivery_lng numeric(9,6),
  add column if not exists delivery_formatted_address text;

alter table public.orders drop constraint if exists orders_delivery_coords_ok;
alter table public.orders add constraint orders_delivery_coords_ok check (
  (delivery_lat is null and delivery_lng is null)
  or (delivery_lat between -90 and 90 and delivery_lng between -180 and 180)
);

-- What Google told OUR server about a place. Server only: RLS on, no policies.
-- Google's terms let us keep coordinates for up to 30 days, so create_order
-- only uses rows fetched in the last 30 days.
create table if not exists public.place_details_cache (
  place_id text primary key,
  formatted_address text not null,
  lat numeric(9,6) not null,
  lng numeric(9,6) not null,
  fetched_at timestamptz not null default now()
);
alter table public.place_details_cache enable row level security;

-- General per-visitor rate limiter for server routes. Server only.
create table if not exists public.api_rate_hits (
  id bigint generated always as identity primary key,
  bucket text not null,
  key_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists api_rate_hits_lookup_idx on public.api_rate_hits (bucket, key_hash, created_at desc);
alter table public.api_rate_hits enable row level security;

-- true = allowed (and counted), false = over the limit.
create or replace function public.rate_limit_hit(p_bucket text, p_key_hash text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  used int;
begin
  -- one visitor's calls are counted one at a time, so bursts can't slip past
  perform pg_advisory_xact_lock(hashtext(p_bucket || ':' || p_key_hash));
  if random() < 0.02 then
    delete from public.api_rate_hits where created_at < now() - interval '1 day';
  end if;
  select count(*) into used from public.api_rate_hits
  where bucket = p_bucket and key_hash = p_key_hash
    and created_at > now() - make_interval(secs => p_window_seconds);
  if used >= p_limit then
    return false;
  end if;
  insert into public.api_rate_hits (bucket, key_hash) values (p_bucket, p_key_hash);
  return true;
end;
$$;
revoke all on function public.rate_limit_hit(text, text, int, int) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, text, int, int) to service_role;

-- create_order: same as before, plus the Google place (delivery only, and only
-- if our server looked that place up in the last 30 days).
create or replace function public.create_order(p_order jsonb, p_items jsonb, p_replaces_token uuid)
returns table(order_id uuid, order_number bigint, tracking_token uuid, paystack_reference text, total_kobo integer)
language plpgsql
set search_path to ''
as $function$
#variable_conflict use_column
declare
  o public.orders;
  it jsonb;
  tp jsonb;
  new_item_id uuid;
  items_sum bigint;
  kind text := coalesce(p_order->>'fulfillment_type', 'delivery');
  place public.place_details_cache;
begin
  if kind not in ('delivery', 'pickup') then
    raise exception 'Unknown fulfillment type %', kind;
  end if;

  if kind = 'delivery' and nullif(p_order->>'delivery_place_id', '') is not null then
    select * into place from public.place_details_cache c
    where c.place_id = p_order->>'delivery_place_id' and c.fetched_at > now() - interval '30 days';
  end if;

  with stale as (
    update public.orders set status = 'expired'
    where status = 'pending_payment' and expires_at < now()
    returning id
  )
  insert into public.order_status_history (order_id, from_status, to_status, note)
  select id, 'pending_payment', 'expired', 'Not paid within 30 minutes' from stale;

  if p_replaces_token is not null then
    with prev as (
      update public.orders set status = 'cancelled'
      where tracking_token = p_replaces_token and status = 'pending_payment'
      returning id
    )
    insert into public.order_status_history (order_id, from_status, to_status, note)
    select id, 'pending_payment', 'cancelled', 'Replaced by a new payment attempt' from prev;
  end if;

  insert into public.orders (
    customer_name, customer_phone, customer_email, fulfillment_type,
    area_id, area_name, delivery_address, delivery_landmark,
    delivery_place_id, delivery_lat, delivery_lng, delivery_formatted_address,
    pickup_location_id, pickup_location_name, pickup_address, scheduled_date,
    subtotal_kobo, delivery_fee_kobo, total_kobo, paystack_reference
  ) values (
    p_order->>'customer_name', p_order->>'customer_phone', p_order->>'customer_email', kind,
    case when kind = 'delivery' then (p_order->>'area_id')::uuid end,
    case when kind = 'delivery' then p_order->>'area_name' end,
    case when kind = 'delivery' then p_order->>'delivery_address' end,
    case when kind = 'delivery' then nullif(p_order->>'delivery_landmark', '') end,
    place.place_id, place.lat, place.lng, place.formatted_address,
    case when kind = 'pickup' then (p_order->>'pickup_location_id')::uuid end,
    case when kind = 'pickup' then p_order->>'pickup_location_name' end,
    case when kind = 'pickup' then p_order->>'pickup_address' end,
    (p_order->>'scheduled_date')::date,
    (p_order->>'subtotal_kobo')::integer, (p_order->>'delivery_fee_kobo')::integer,
    (p_order->>'total_kobo')::integer, p_order->>'paystack_reference'
  )
  returning * into o;

  if jsonb_array_length(p_items) = 0 then
    raise exception 'An order needs at least one item';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    insert into public.order_items (
      order_id, variant_id, product_name, variant_label, variant_price_kobo,
      unit_price_kobo, quantity, line_total_kobo, note
    ) values (
      o.id, (it->>'variant_id')::uuid, it->>'product_name', it->>'variant_label',
      (it->>'variant_price_kobo')::integer, (it->>'unit_price_kobo')::integer,
      (it->>'quantity')::integer,
      (it->>'unit_price_kobo')::integer * (it->>'quantity')::integer,
      nullif(it->>'note', '')
    )
    returning id into new_item_id;

    for tp in select * from jsonb_array_elements(coalesce(it->'toppings', '[]'::jsonb)) loop
      insert into public.order_item_toppings (order_item_id, topping_id, topping_name, unit_price_kobo, quantity)
      values (new_item_id, (tp->>'topping_id')::uuid, tp->>'topping_name',
              (tp->>'unit_price_kobo')::integer, (tp->>'quantity')::integer);
    end loop;
  end loop;

  select coalesce(sum(oi.line_total_kobo), 0) into items_sum
  from public.order_items oi where oi.order_id = o.id;
  if items_sum <> o.subtotal_kobo then
    raise exception 'Subtotal % does not match items %', o.subtotal_kobo, items_sum;
  end if;

  insert into public.order_status_history (order_id, from_status, to_status, note)
  values (o.id, null, 'pending_payment', 'Order placed, waiting for payment');

  return query select o.id, o.order_number, o.tracking_token, o.paystack_reference, o.total_kobo;
end;
$function$;
revoke all on function public.create_order(jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.create_order(jsonb, jsonb, uuid) to service_role;
