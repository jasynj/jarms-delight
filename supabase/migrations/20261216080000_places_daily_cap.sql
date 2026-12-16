-- Site-wide daily cap on Google Places calls (decided 2026-12-16), because the
-- Google free trial won't let us lower Google's own quotas. Counted per Lagos
-- day. Server only: RLS on, no policies.
create table if not exists public.api_daily_counts (
  bucket text not null,
  day date not null,
  count int not null default 0,
  primary key (bucket, day)
);
alter table public.api_daily_counts enable row level security;

-- true = allowed (and counted). One statement, so two calls at the same
-- moment can never both take the last slot.
create or replace function public.daily_cap_hit(p_bucket text, p_limit int)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  n int;
begin
  insert into public.api_daily_counts as c (bucket, day, count)
  values (p_bucket, (now() at time zone 'Africa/Lagos')::date, 1)
  on conflict (bucket, day) do update set count = c.count + 1
    where c.count < p_limit
  returning c.count into n;
  return n is not null and n <= p_limit;
end;
$$;
revoke all on function public.daily_cap_hit(text, int) from public, anon, authenticated;
grant execute on function public.daily_cap_hit(text, int) to service_role;
