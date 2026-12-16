create policy "Staff can read all products" on public.products
  for select to authenticated using ((select private.is_staff()));
create policy "Staff can read all sizes" on public.product_variants
  for select to authenticated using ((select private.is_staff()));
create policy "Staff can read all zones" on public.delivery_zones
  for select to authenticated using ((select private.is_staff()));
create policy "Staff can read all areas" on public.delivery_areas
  for select to authenticated using ((select private.is_staff()));
create policy "Staff can read all pickup locations" on public.pickup_locations
  for select to authenticated using ((select private.is_staff()));
create policy "Staff can read all orders" on public.orders
  for select to authenticated using ((select private.is_staff()));
create policy "Staff can read all order items" on public.order_items
  for select to authenticated using ((select private.is_staff()));
create policy "Staff can read order history" on public.order_status_history
  for select to authenticated using ((select private.is_staff()));

create function private.prevent_history_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'order_status_history is append-only';
end;
$$;

create trigger order_status_history_no_change
  before update or delete on public.order_status_history
  for each row execute function private.prevent_history_changes();

create trigger order_status_history_no_truncate
  before truncate on public.order_status_history
  for each statement execute function private.prevent_history_changes();
