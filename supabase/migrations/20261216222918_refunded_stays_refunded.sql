-- A refunded order must never become "paid" again (found in Jason's review, 2026-12-16).
--
-- Before: mark_order_paid only stopped early when payment_status = 'paid'.
-- If a late verify or webhook said "success" for a refunded order, it would
-- flip status and payment_status back to 'paid'.
--
-- Now: a refunded order keeps its status and payment status. We flag it for
-- staff, write one history note (not one per repeated webhook), and return
-- 'refunded' so the caller treats it as handled: no email, no error page.
-- Everything else is unchanged (late or replaced attempts still become paid
-- with a flag; wrong amount is still refused).
create or replace function public.mark_order_paid(
  p_reference text, p_amount_kobo bigint, p_currency text, p_paid_at timestamptz, p_source text)
returns table(result text, order_id uuid, tracking_token uuid)
language plpgsql
set search_path to ''
as $function$
#variable_conflict use_column
declare
  o public.orders;
  late_flag text;
  refund_flag constant text :=
    'Payment confirmation arrived after this order was refunded. Check Paystack before doing anything.';
begin
  select * into o from public.orders where paystack_reference = p_reference for update;
  if not found then
    return query select 'not_found'::text, null::uuid, null::uuid;
    return;
  end if;

  if o.payment_status = 'refunded' or o.refunded_at is not null then
    if o.flag_reason is distinct from refund_flag then
      update public.orders set flag_reason = refund_flag where id = o.id;
      insert into public.order_status_history (order_id, from_status, to_status, note)
      values (o.id, o.status, o.status,
              format('Paystack (%s) reported a successful payment after the refund. Order left as refunded.', p_source));
    end if;
    return query select 'refunded'::text, o.id, o.tracking_token;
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
$function$;
