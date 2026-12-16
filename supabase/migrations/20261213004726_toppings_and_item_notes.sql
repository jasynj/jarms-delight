-- (Copy of the migration applied in Supabase.)

-- Which products can take toppings (Parfait only for now).
alter table public.products add column allows_toppings boolean not null default false;
update public.products set allows_toppings = true where category = 'parfait';

-- Toppings. Same price on every size. Prices below are PLACEHOLDERS until the owner confirms.
create table public.toppings (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  description text,                      -- "What's in each topping"
  portion text,                          -- display only, e.g. "10 pieces"
  price_kobo integer not null check (price_kobo >= 0),
  is_available boolean not null default true,  -- false = out today (staff can toggle)
  is_active boolean not null default true,     -- false = hidden (owner only)
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index toppings_name_unique on public.toppings (lower(name));
alter table public.toppings enable row level security;

create policy "Anyone can read active toppings" on public.toppings
  for select to anon, authenticated using (is_active);
create policy "Staff can read all toppings" on public.toppings
  for select to authenticated using ((select private.is_staff()));

insert into public.toppings (name, description, portion, price_kobo, sort_order) values
  ('Almonds',        'Whole roasted almonds',      '10 pieces', 200000, 1),
  ('Apple',          'Fresh diced green apple',    null,        150000, 2),
  ('Blueberries',    'Fresh blueberries',          null,        180000, 3),
  ('Cashews',        'Roasted cashew nuts',        null,        200000, 4),
  ('Coconut flakes', 'Toasted coconut flakes',     null,        150000, 5),
  ('Granola',        'Extra Jarms granola',        null,        150000, 6),
  ('Grapes',         'Fresh red grapes, halved',   null,        180000, 7),
  ('Strawberries',   'Fresh strawberries',         null,        180000, 8);

-- Kitchen note per ordered item (optional, short).
alter table public.order_items
  add column note text check (note is null or char_length(note) <= 200);

-- Toppings on an ordered item. Name and price are SNAPSHOTS so old orders keep what was paid.
create table public.order_item_toppings (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  topping_id uuid not null references public.toppings (id),
  topping_name text not null,
  unit_price_kobo integer not null check (unit_price_kobo >= 0),
  quantity integer not null check (quantity between 1 and 5),  -- per item, max 5 of each
  created_at timestamptz not null default now(),
  unique (order_item_id, topping_id)
);
create index order_item_toppings_topping_id_idx on public.order_item_toppings (topping_id);
alter table public.order_item_toppings enable row level security;

-- Same rule as order_items: never public; staff read; all writes via our server.
create policy "Staff can read all order item toppings" on public.order_item_toppings
  for select to authenticated using ((select private.is_staff()));
