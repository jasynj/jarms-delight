-- Staff actions. ALL staff writes go through these two functions, called by
-- our server with the secret key after it has checked who is logged in.
--
-- Why the rules live HERE and not only in the app:
-- - One place decides what's allowed, inside one transaction, with the order
--   row locked. Two phones pressing buttons at the same moment can't both win.
-- - Even a bug in the app can't skip a step or let staff undo.
--
-- The server passes p_actor = the logged-in user's id (verified with Supabase
-- Auth). The function looks up that person's role itself; it never trusts a
-- role sent from the app.

create or replace function public.staff_order_action(
  p_actor uuid,
  p_order_id uuid,
  p_action text,            -- accept | start | send | deliver | reject | mark_refunded | undo
  p_expected_status text,   -- status the person was looking at; if it changed, refuse
  p_reason text default null,       -- reject: why (shown to the customer)
  p_rider_name text default null,   -- send: rider details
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

  -- Each action allows exactly one starting status (no skipping steps).
  case p_action
    when 'accept'  then if o.status = 'paid'             then next_status := 'accepted';         note := 'Accepted'; end if;
    when 'start'   then if o.status = 'accepted'         then next_status := 'preparing';        note := 'Started making it'; end if;
    when 'send'    then
      if o.status = 'preparing' then
        if coalesce(btrim(p_rider_name), '') = '' or coalesce(btrim(p_rider_phone), '') = '' then
          return query select 'rider_needed'::text, o.status; return;
        end if;
        next_status := 'out_for_delivery';
        note := format('Sent out with %s (%s)', btrim(p_rider_name), btrim(p_rider_phone));
      end if;
    when 'deliver' then if o.status = 'out_for_delivery' then next_status := 'delivered';        note := 'Delivered'; end if;
    when 'reject'  then
      -- Only paid orders that haven't left the kitchen.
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
        -- Back to whatever it was before it was rejected.
        select h.from_status into prev_status from public.order_status_history h
        where h.order_id = o.id and h.to_status = 'rejected' order by h.created_at desc limit 1;
      else
        prev_status := case o.status
          when 'accepted' then 'paid'
          when 'preparing' then 'accepted'
          when 'out_for_delivery' then 'preparing'
          when 'delivered' then 'out_for_delivery'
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

-- Sold out / back in stock, for a size or a topping. Staff and owner.
-- Changes is_available only (never price, name or is_active).
create or replace function public.staff_set_available(
  p_actor uuid,
  p_kind text,        -- 'size' or 'topping'
  p_id uuid,
  p_available boolean
)
returns text
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.staff_profiles where user_id = p_actor and is_active) then
    return 'not_staff';
  end if;
  if p_kind = 'size' then
    update public.product_variants set is_available = p_available where id = p_id;
  elsif p_kind = 'topping' then
    update public.toppings set is_available = p_available where id = p_id;
  else
    return 'unknown_kind';
  end if;
  return case when found then 'ok' else 'not_found' end;
end;
$$;

revoke all on function public.staff_order_action(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.staff_set_available(uuid, text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.staff_order_action(uuid, uuid, text, text, text, text, text) to service_role;
grant execute on function public.staff_set_available(uuid, text, uuid, boolean) to service_role;
