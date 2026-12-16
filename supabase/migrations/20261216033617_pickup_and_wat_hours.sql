-- Pickup paid online + confirmed opening hours (decided 2026-12-16).
-- Additive: no columns or rows are removed. All times are Lagos time (WAT).

-- 1) Opening hours for orders: Monday to Saturday, 8am to 5pm. Sunday closed.
update public.store_hours set is_open = true, opens_at = '08:00', closes_at = '17:00'
where day_of_week between 1 and 6;
update public.store_hours set is_open = false, opens_at = null, closes_at = null
where day_of_week = 0;

-- 2) Pickup places. The table already had the hours columns; add a stable
--    slug (so this file can run twice safely) and sanity checks.
--    preorder_cutoff_hours = orders for a pickup DAY close this many hours
--    before that day's closing time (closes_at), in Lagos time.
alter table public.pickup_locations add column if not exists slug text;
create unique index if not exists pickup_locations_slug_key on public.pickup_locations (slug);
alter table public.pickup_locations drop constraint if exists pickup_locations_hours_ok;
alter table public.pickup_locations add constraint pickup_locations_hours_ok check (
  opens_at is not null and closes_at is not null and opens_at < closes_at
  and cardinality(open_days) > 0 and open_days <@ array[0,1,2,3,4,5,6]::smallint[]
) not valid;

insert into public.pickup_locations (slug, name, address, open_days, opens_at, closes_at, preorder_cutoff_hours, sort_order)
values
  -- Our kitchen, during normal work hours. Same-day pickup until 4pm.
  ('gbagada', 'Gbagada (our kitchen)', 'Adebayo Munis Close, Gbagada, Lagos',
   array[1,2,3,4,5,6]::smallint[], '08:00', '17:00', 1, 1),
  -- Church pickup. ASSUMED Sunday only (Jason to confirm). 21 hours before
  -- Sunday 2pm = Saturday 5pm, the end of the last work day before it.
  ('dominion-city', 'Dominion City, Ikeja', '75 Kudirat Abiola Way, Oregun/Opebi, Ikeja, Lagos',
   array[0]::smallint[], '09:00', '14:00', 21, 2)
on conflict (slug) do nothing;

-- 3) Orders: keep a copy of the pickup address as it was when ordered
--    (like area_name), and a pickup order always has a pickup day.
alter table public.orders add column if not exists pickup_address text;
alter table public.orders drop constraint if exists orders_pickup_needs_date;
alter table public.orders add constraint orders_pickup_needs_date
  check (fulfillment_type <> 'pickup' or scheduled_date is not null);

-- 4) create_order now takes delivery OR pickup. Same signature as before.
create or replace function public.create_order(
  p_order jsonb,
  p_items jsonb,
  p_replaces_token uuid
)
returns table (order_id uuid, order_number bigint, tracking_token uuid, paystack_reference text, total_kobo integer)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  o public.orders;
  it jsonb;
  tp jsonb;
  new_item_id uuid;
  items_sum bigint;
  kind text := coalesce(p_order->>'fulfillment_type', 'delivery');
begin
  if kind not in ('delivery', 'pickup') then
    raise exception 'Unknown fulfillment type %', kind;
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

  -- The table's check constraints still enforce: delivery has an area and
  -- address; pickup has a place, a day and NO delivery fee.
  insert into public.orders (
    customer_name, customer_phone, customer_email, fulfillment_type,
    area_id, area_name, delivery_address, delivery_landmark,
    pickup_location_id, pickup_location_name, pickup_address, scheduled_date,
    subtotal_kobo, delivery_fee_kobo, total_kobo, paystack_reference
  ) values (
    p_order->>'customer_name', p_order->>'customer_phone', p_order->>'customer_email', kind,
    case when kind = 'delivery' then (p_order->>'area_id')::uuid end,
    case when kind = 'delivery' then p_order->>'area_name' end,
    case when kind = 'delivery' then p_order->>'delivery_address' end,
    case when kind = 'delivery' then nullif(p_order->>'delivery_landmark', '') end,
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
$$;

-- 5) Staff steps for pickup: preparing -> ready_for_pickup -> collected.
--    Delivery is unchanged: preparing -> out_for_delivery -> delivered.
create or replace function public.staff_order_action(
  p_actor uuid,
  p_order_id uuid,
  p_action text,            -- accept | start | send | deliver | ready | collect | reject | mark_refunded | undo
  p_expected_status text,
  p_reason text default null,
  p_rider_name text default null,
  p_rider_phone text default null
)
returns table (result text, new_status text)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor_role text;
  o public.orders;
  next_status text;
  note text;
  prev_status text;
begin
  select role into actor_role from public.staff_profiles where user_id = p_actor and is_active;
  if actor_role is null then
    return query select 'not_staff'::text, null::text; return;
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then
    return query select 'not_found'::text, null::text; return;
  end if;

  if o.status is distinct from p_expected_status then
    return query select 'changed'::text, o.status; return;
  end if;

  case p_action
    when 'accept'  then if o.status = 'paid'     then next_status := 'accepted';  note := 'Accepted'; end if;
    when 'start'   then if o.status = 'accepted' then next_status := 'preparing'; note := 'Started making it'; end if;
    when 'send'    then
      if o.status = 'preparing' and o.fulfillment_type = 'delivery' then
        if coalesce(btrim(p_rider_name), '') = '' or coalesce(btrim(p_rider_phone), '') = '' then
          return query select 'rider_needed'::text, o.status; return;
        end if;
        next_status := 'out_for_delivery';
        note := format('Sent out with %s (%s)', btrim(p_rider_name), btrim(p_rider_phone));
      end if;
    when 'deliver' then if o.status = 'out_for_delivery' then next_status := 'delivered'; note := 'Delivered'; end if;
    when 'ready'   then
      if o.status = 'preparing' and o.fulfillment_type = 'pickup' then
        next_status := 'ready_for_pickup'; note := 'Ready for pickup';
      end if;
    when 'collect' then if o.status = 'ready_for_pickup' then next_status := 'collected'; note := 'Collected by the customer'; end if;
    when 'reject'  then
      if o.status in ('paid', 'accepted', 'preparing') then
        if coalesce(btrim(p_reason), '') = '' then
          return query select 'reason_needed'::text, o.status; return;
        end if;
        next_status := 'rejected';
        note := 'Rejected: ' || btrim(p_reason);
      end if;
    when 'mark_refunded' then
      if o.status = 'rejected' and o.payment_status = 'paid' then
        update public.orders set payment_status = 'refunded', refunded_at = now() where id = o.id;
        insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
        values (o.id, o.status, o.status, p_actor, 'Marked as refunded (refund done in the Paystack dashboard)');
        return query select 'ok'::text, o.status; return;
      end if;
    when 'undo' then
      if actor_role <> 'owner' then
        return query select 'owner_only'::text, o.status; return;
      end if;
      if o.payment_status = 'refunded' then
        return query select 'not_allowed'::text, o.status; return;
      end if;
      if o.status = 'rejected' then
        select h.from_status into prev_status from public.order_status_history h
        where h.order_id = o.id and h.to_status = 'rejected' order by h.created_at desc limit 1;
      else
        prev_status := case o.status
          when 'accepted' then 'paid'
          when 'preparing' then 'accepted'
          when 'out_for_delivery' then 'preparing'
          when 'delivered' then 'out_for_delivery'
          when 'ready_for_pickup' then 'preparing'
          when 'collected' then 'ready_for_pickup'
        end;
      end if;
      if prev_status is not null then
        next_status := prev_status;
        note := 'Owner undid the last step';
      end if;
    else
      return query select 'unknown_action'::text, o.status; return;
  end case;

  if next_status is null then
    return query select 'not_allowed'::text, o.status; return;
  end if;

  update public.orders set
    status = next_status,
    rejection_reason = case when next_status = 'rejected' then btrim(p_reason)
                            when p_action = 'undo' and o.status = 'rejected' then null
                            else rejection_reason end,
    rider_name  = case when p_action = 'send' then btrim(p_rider_name)  else rider_name end,
    rider_phone = case when p_action = 'send' then btrim(p_rider_phone) else rider_phone end
  where id = o.id;

  insert into public.order_status_history (order_id, from_status, to_status, changed_by, note)
  values (o.id, o.status, next_status, p_actor, note);

  return query select 'ok'::text, next_status;
end;
$$;

-- create or replace keeps grants, but say it again so this file stands alone.
revoke all on function public.create_order(jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.create_order(jsonb, jsonb, uuid) to service_role;
revoke all on function public.staff_order_action(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.staff_order_action(uuid, uuid, text, text, text, text, text) to service_role;
