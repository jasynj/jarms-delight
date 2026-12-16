-- "Track my order" without an account (decided 2026-12-16): the customer
-- types their order number + the phone number used at checkout, and gets
-- sent to their private /track/<token> page. Additive only.

-- Attempts, for rate limiting. Server only: RLS on, no policies at all.
-- ip_hash is a hash of the visitor's IP, not the IP itself.
create table if not exists public.track_lookup_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  order_number bigint,
  created_at timestamptz not null default now()
);
create index if not exists track_lookup_attempts_ip_idx on public.track_lookup_attempts (ip_hash, created_at desc);
create index if not exists track_lookup_attempts_order_idx on public.track_lookup_attempts (order_number, created_at desc);
alter table public.track_lookup_attempts enable row level security;

-- One call does the limit check, records the attempt and looks the order up,
-- so it can't be raced and every attempt counts.
-- Limits: 5 tries per 10 minutes per visitor (IP) AND per order number.
-- The lookup is ONE query matching number AND phone together, so a wrong
-- number and a wrong phone do exactly the same work and look the same.
create or replace function public.track_lookup(
  p_ip_hash text,
  p_order_number bigint,
  p_phone10 text          -- last 10 digits of the phone, e.g. '8031234567'
)
returns table (result text, tracking_token uuid)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  by_ip int;
  by_order int;
  token uuid;
begin
  delete from public.track_lookup_attempts where created_at < now() - interval '1 day';

  select count(*) into by_ip from public.track_lookup_attempts
  where ip_hash = p_ip_hash and created_at > now() - interval '10 minutes';
  select count(*) into by_order from public.track_lookup_attempts
  where order_number = p_order_number and created_at > now() - interval '10 minutes';
  if by_ip >= 5 or by_order >= 5 then
    return query select 'limited'::text, null::uuid; return;
  end if;

  insert into public.track_lookup_attempts (ip_hash, order_number) values (p_ip_hash, p_order_number);

  select o.tracking_token into token from public.orders o
  where o.order_number = p_order_number
    and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10) = p_phone10;

  if token is null then
    return query select 'no_match'::text, null::uuid; return;
  end if;
  return query select 'ok'::text, token;
end;
$$;

revoke all on function public.track_lookup(text, bigint, text) from public, anon, authenticated;
grant execute on function public.track_lookup(text, bigint, text) to service_role;
