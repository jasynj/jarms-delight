create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  fee_kobo integer check (fee_kobo > 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
comment on column public.delivery_zones.fee_kobo is 'null = custom quote, no online checkout (WhatsApp instead)';

create table public.delivery_areas (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.delivery_zones(id) on delete restrict,
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index delivery_areas_zone_id_idx on public.delivery_areas (zone_id);

create table public.pickup_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  open_days smallint[] not null,
  opens_at time,
  closes_at time,
  preorder_cutoff_hours integer check (preorder_cutoff_hours >= 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
comment on column public.pickup_locations.open_days is '0 = Sunday ... 6 = Saturday';
comment on column public.pickup_locations.preorder_cutoff_hours is 'hours before opening that orders stop; null = no cutoff';

alter table public.delivery_zones enable row level security;
alter table public.delivery_areas enable row level security;
alter table public.pickup_locations enable row level security;

create policy "Anyone can read active zones" on public.delivery_zones
  for select to anon, authenticated using (is_active);
create policy "Anyone can read active areas of active zones" on public.delivery_areas
  for select to anon, authenticated using (
    is_active and exists (select 1 from public.delivery_zones z where z.id = zone_id and z.is_active));
create policy "Anyone can read active pickup locations" on public.pickup_locations
  for select to anon, authenticated using (is_active);
