-- The table already had a "Gbagada (main)" row (with the full street address)
-- that the previous migration didn't see, so it added a second Gbagada row.
-- Keep the original row, give it the slug and the confirmed hours, and remove
-- the duplicate (created minutes earlier, never used by any order).
delete from public.pickup_locations
where slug = 'gbagada' and name = 'Gbagada (our kitchen)'
  and exists (select 1 from public.pickup_locations where slug is null and name = 'Gbagada (main)')
  and not exists (select 1 from public.orders o where o.pickup_location_id = pickup_locations.id);

update public.pickup_locations
set slug = 'gbagada', name = 'Gbagada (our kitchen)',
    open_days = array[1,2,3,4,5,6]::smallint[], opens_at = '08:00', closes_at = '17:00',
    preorder_cutoff_hours = 1, sort_order = 1, is_active = true
where slug is null and name = 'Gbagada (main)';

alter table public.pickup_locations validate constraint pickup_locations_hours_ok;
