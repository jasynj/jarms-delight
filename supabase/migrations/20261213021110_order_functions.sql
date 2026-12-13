-- Two functions our SERVER calls (with the secret key) during checkout.
-- Each runs as ONE transaction: either everything is saved or nothing is.
-- That matters for money: we never want an order without its items, or a
-- "paid" order without its history row.
--
-- Security:
-- - They live in `public` only because that is the schema the Supabase API can
--   call. EXECUTE is revoked from everyone except service_role, so browsers
--   (anon / logged-in users) get "permission denied".
-- - SECURITY INVOKER (the default): they run with the caller's rights. Our
--   server calls them as service_role, so nothing extra is granted.
-- - search_path = '' and fully qualified names stop anyone hijacking a table
--   name with a lookalike in another schema.

-- 1) Create one payment attempt: order + items + toppings + history row.
--    Prices here were already worked out by our server from fresh database
--    reads; this function double-checks the sums add up.
create or replace function public.create_order(
  p_order jsonb,            -- customer, delivery and money fields
  p_items jsonb,            -- [{variant_id, product_name, variant_label, variant_price_kobo,
                            --   unit_price_kobo, quantity, note, toppings:[{topping_id, topping_name, unit_price_kobo, quantity}]}]
  p_replaces_token uuid     -- tracking token of this browser's previous unpaid attempt, or null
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
begin
  -- Tidy up: unpaid attempts older than 30 minutes become "expired".
  with stale as (
    update public.orders set status = 'expired'
    where status = 'pending_payment' and expires_at < now()
    returning id
  )
  insert into public.order_status_history (order_id, from_status, to_status, note)
  select id, 'pending_payment', 'expired', 'Not paid within 30 minutes' from stale;

  -- A new Pay press replaces this browser's previous unpaid attempt.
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
    area_id, area_name, delivery_address, delivery_landmark, scheduled_date,
    subtotal_kobo, delivery_fee_kobo, total_kobo, paystack_reference
  ) values (
    p_order->>'customer_name', p_order->>'customer_phone', p_order->>'customer_email', 'delivery',
    (p_order->>'area_id')::uuid, p_order->>'area_name', p_order->>'delivery_address',
    nullif(p_order->>'delivery_landmark', ''), (p_order->>'scheduled_date')::date,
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

  -- Belt and braces: the subtotal must equal the sum of the lines.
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

-- 2) Mark an order paid after OUR SERVER verified the payment with Paystack.
--    Safe to call twice (callback + webhook): the second call changes nothing.
create or replace function public.mark_order_paid(
  p_reference text,
  p_amount_kobo bigint,   -- what Paystack says was paid
  p_currency text,
  p_paid_at timestamptz,
  p_source text           -- 'callback' or 'webhook', for the history note
)
returns table (result text, order_id uuid, tracking_token uuid)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  o public.orders;
  late_flag text;
begin
  -- FOR UPDATE locks the row, so the callback and the webhook arriving at the
  -- same moment can't both mark it paid.
  select * into o from public.orders where paystack_reference = p_reference for update;
  if not found then
    return query select 'not_found'::text, null::uuid, null::uuid;
    return;
  end if;

  if o.payment_status = 'paid' then
    return query select 'already_paid'::text, o.id, o.tracking_token;
    return;
  end if;

  if p_currency is distinct from 'NGN' or p_amount_kobo is distinct from o.total_kobo then
    update public.orders
    set flag_reason = format('Paystack reported %s %s but the order total is NGN %s. Not marked paid. Check Paystack before doing anything.',
                             p_currency, p_amount_kobo, o.total_kobo)
    where id = o.id;
    return query select 'amount_mismatch'::text, o.id, o.tracking_token;
    return;
  end if;

  late_flag := case
    when o.status = 'cancelled' then 'Paid for an attempt the customer had replaced with a newer one. Check Paystack for a second payment before making it.'
    when o.status = 'expired' or (o.status = 'pending_payment' and o.expires_at < now())
      then 'Paid after the 30 minutes ran out. Check the items are still available before accepting.'
  end;

  update public.orders
  set status = 'paid', payment_status = 'paid', paid_at = coalesce(p_paid_at, now()),
      flag_reason = coalesce(late_flag, flag_reason)
  where id = o.id;

  insert into public.order_status_history (order_id, from_status, to_status, note)
  values (o.id, o.status, 'paid', format('Payment confirmed with Paystack (%s)', p_source));

  return query select 'paid'::text, o.id, o.tracking_token;
end;
$$;

revoke all on function public.create_order(jsonb, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.mark_order_paid(text, bigint, text, timestamptz, text) from public, anon, authenticated;
grant execute on function public.create_order(jsonb, jsonb, uuid) to service_role;
grant execute on function public.mark_order_paid(text, bigint, text, timestamptz, text) to service_role;
