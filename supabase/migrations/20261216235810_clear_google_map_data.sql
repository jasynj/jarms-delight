-- Google Maps Platform terms: we may keep Google's map data (coordinates and
-- the formatted address) for at most 30 days. The place id may be kept.
-- Agreed by Jason 2026-12-16. Additive only.
--
-- Two parts:
-- 1. Right away: when an order is marked delivered or collected, the database
--    itself clears delivery_lat, delivery_lng and delivery_formatted_address.
--    The rider no longer needs them. The customer's own typed address
--    (delivery_address) and delivery_place_id are kept.
-- 2. Safety net, once a day: anything still holding Google data after 29 days
--    (rejected, expired or never-finished orders), and cached place lookups
--    older than 29 days, is cleared. One day of margin under Google's 30.

-- 1. Clear on delivered / collected -----------------------------------------
create or replace function private.clear_map_data_when_done()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status in ('delivered', 'collected') and new.status is distinct from old.status then
    new.delivery_lat := null;
    new.delivery_lng := null;
    new.delivery_formatted_address := null;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_clear_map_data_when_done on public.orders;
create trigger orders_clear_map_data_when_done
  before update of status on public.orders
  for each row execute function private.clear_map_data_when_done();

-- 2. Daily safety net -------------------------------------------------------
create or replace function private.clear_old_map_data()
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.orders
  set delivery_lat = null, delivery_lng = null, delivery_formatted_address = null
  where (delivery_lat is not null or delivery_formatted_address is not null)
    and created_at < now() - interval '29 days';

  delete from public.place_details_cache
  where fetched_at < now() - interval '29 days';
end;
$$;

revoke all on function private.clear_old_map_data() from public, anon, authenticated;

create extension if not exists pg_cron;

-- 03:00 Lagos time (02:00 UTC), every day. Re-running this file replaces the job.
select cron.schedule('clear-old-google-map-data', '0 2 * * *', $$select private.clear_old_map_data()$$);
