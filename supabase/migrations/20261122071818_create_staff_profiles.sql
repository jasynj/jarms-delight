create table public.staff_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('owner','staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.staff_profiles enable row level security;

create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff_profiles
    where user_id = (select auth.uid()) and is_active
  );
$$;

create function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff_profiles
    where user_id = (select auth.uid()) and is_active and role = 'owner'
  );
$$;

revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_owner() to authenticated;

create policy "Staff can read their own profile"
  on public.staff_profiles for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners can read all staff profiles"
  on public.staff_profiles for select to authenticated
  using (public.is_owner());
