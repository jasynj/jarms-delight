-- Owner Menu page (decided 2026-12-16): the owner adds products and sizes,
-- changes prices, uploads photos and hides/shows items from /staff/menu.
-- Additive only. Nothing is ever deleted: items are hidden, so old orders
-- (which keep their own copy of names and prices) stay intact.

-- 1) Change log: who changed what, from what, to what. Append-only.
create table if not exists public.menu_change_log (
  id uuid primary key default gen_random_uuid(),
  changed_by uuid not null references public.staff_profiles (user_id) on delete restrict,
  entity text not null check (entity in ('product', 'size', 'topping')),
  entity_id uuid not null,
  entity_name text not null,      -- "Parfait 330 ml", readable without joins
  field text not null,            -- 'created' | 'price_kobo' | 'is_active' | 'image_url'
  old_value text,
  new_value text,
  created_at timestamptz not null default now()
);
create index if not exists menu_change_log_created_at_idx on public.menu_change_log (created_at desc);
alter table public.menu_change_log enable row level security;
drop policy if exists "Staff can read the menu change log" on public.menu_change_log;
create policy "Staff can read the menu change log" on public.menu_change_log
  for select to authenticated using ((select private.is_staff()));
-- No insert/update/delete policies: only our server (service role) writes, via the function below.

create or replace function private.prevent_menu_log_changes()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'menu_change_log is append-only';
end;
$$;
drop trigger if exists menu_change_log_no_change on public.menu_change_log;
create trigger menu_change_log_no_change before update or delete on public.menu_change_log
  for each row execute function private.prevent_menu_log_changes();

-- 2) Photo storage: public to read (menu photos), written only by our server
--    with the secret key. No storage.objects policies = nobody else can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-photos', 'menu-photos', true, 2097152, array['image/webp'])
on conflict (id) do nothing;

-- 3) Every owner change goes through this ONE function, called by our server
--    after it checked the login. Like staff_order_action, it looks the role up
--    itself from p_actor and refuses anyone who isn't an active owner.
--    Prices arrive in kobo, already parsed by the server; checked again here.
create or replace function public.owner_menu_change(
  p_actor uuid,
  p_action text,
  p_data jsonb
)
returns table (result text, new_id uuid)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor_role text;
  min_price constant integer := 10000;     -- N100
  max_price constant integer := 50000000;  -- N500,000
  v_id uuid := nullif(p_data->>'id', '')::uuid;
  v_price integer;
  v_active boolean;
  p public.products;
  v public.product_variants;
  t public.toppings;
  new_row_id uuid;
  v_name text;
  v_label text;
  v_category text;
begin
  select role into actor_role from public.staff_profiles where user_id = p_actor and is_active;
  if actor_role is null then return query select 'not_staff'::text, null::uuid; return; end if;
  if actor_role <> 'owner' then return query select 'owner_only'::text, null::uuid; return; end if;

  if p_action in ('set_size_price', 'set_topping_price', 'add_size') then
    v_price := (p_data->>'price_kobo')::integer;
    if v_price is null or v_price < min_price or v_price > max_price or v_price % 100 <> 0 then
      return query select 'bad_price'::text, null::uuid; return;
    end if;
  end if;
  if p_action like 'set_%_active' then
    v_active := (p_data->>'active')::boolean;
    if v_active is null then return query select 'bad_input'::text, null::uuid; return; end if;
  end if;

  case p_action
    when 'add_product' then
      v_name := btrim(coalesce(p_data->>'name', ''));
      v_category := p_data->>'category';
      if char_length(v_name) < 2 or char_length(v_name) > 60 then return query select 'bad_name'::text, null::uuid; return; end if;
      if v_category not in ('parfait', 'yogurt', 'granola', 'bread') then return query select 'bad_category'::text, null::uuid; return; end if;
      if exists (select 1 from public.products x where lower(x.name) = lower(v_name)) then
        return query select 'duplicate'::text, null::uuid; return;
      end if;
      insert into public.products (name, category, description, allows_toppings, sort_order, is_active)
      values (v_name, v_category, nullif(btrim(coalesce(p_data->>'description', '')), ''),
              coalesce((p_data->>'allows_toppings')::boolean, false),
              (select coalesce(max(x.sort_order), 0) + 1 from public.products x),
              -- A new product starts HIDDEN, so it never shows on the menu with no sizes.
              false)
      returning id into new_row_id;
      insert into public.menu_change_log (changed_by, entity, entity_id, entity_name, field, new_value)
      values (p_actor, 'product', new_row_id, v_name, 'created', v_category);
      return query select 'ok'::text, new_row_id; return;

    when 'add_size' then
      select * into p from public.products where id = v_id;
      if not found then return query select 'not_found'::text, null::uuid; return; end if;
      v_label := btrim(coalesce(p_data->>'label', ''));
      if char_length(v_label) < 1 or char_length(v_label) > 40 then return query select 'bad_label'::text, null::uuid; return; end if;
      if exists (select 1 from public.product_variants x where x.product_id = p.id and lower(x.label) = lower(v_label)) then
        return query select 'duplicate'::text, null::uuid; return;
      end if;
      begin
        insert into public.product_variants (product_id, label, price_kobo, sort_order, is_active, is_available)
        values (p.id, v_label, v_price,
                (select coalesce(max(x.sort_order), 0) + 1 from public.product_variants x where x.product_id = p.id),
                true, true)
        returning id into new_row_id;
      exception when unique_violation then
        return query select 'duplicate'::text, null::uuid; return;
      end;
      insert into public.menu_change_log (changed_by, entity, entity_id, entity_name, field, new_value)
      values (p_actor, 'size', new_row_id, p.name || ' ' || v_label, 'created', v_price::text);
      return query select 'ok'::text, new_row_id; return;

    when 'set_size_price' then
      select * into v from public.product_variants where id = v_id for update;
      if not found then return query select 'not_found'::text, null::uuid; return; end if;
      if v.price_kobo = v_price then return query select 'ok'::text, v.id; return; end if;
      update public.product_variants set price_kobo = v_price where id = v.id;
      insert into public.menu_change_log (changed_by, entity, entity_id, entity_name, field, old_value, new_value)
      select p_actor, 'size', v.id, pr.name || ' ' || v.label, 'price_kobo', v.price_kobo::text, v_price::text
      from public.products pr where pr.id = v.product_id;
      return query select 'ok'::text, v.id; return;

    when 'set_size_active' then
      select * into v from public.product_variants where id = v_id for update;
      if not found then return query select 'not_found'::text, null::uuid; return; end if;
      if v.is_active = v_active then return query select 'ok'::text, v.id; return; end if;
      update public.product_variants set is_active = v_active where id = v.id;
      insert into public.menu_change_log (changed_by, entity, entity_id, entity_name, field, old_value, new_value)
      select p_actor, 'size', v.id, pr.name || ' ' || v.label, 'is_active', v.is_active::text, v_active::text
      from public.products pr where pr.id = v.product_id;
      return query select 'ok'::text, v.id; return;

    when 'set_product_active' then
      select * into p from public.products where id = v_id for update;
      if not found then return query select 'not_found'::text, null::uuid; return; end if;
      if p.is_active = v_active then return query select 'ok'::text, p.id; return; end if;
      -- Showing a product with no visible size would show an empty product.
      if v_active and not exists (select 1 from public.product_variants x where x.product_id = p.id and x.is_active) then
        return query select 'needs_size'::text, p.id; return;
      end if;
      update public.products set is_active = v_active where id = p.id;
      insert into public.menu_change_log (changed_by, entity, entity_id, entity_name, field, old_value, new_value)
      values (p_actor, 'product', p.id, p.name, 'is_active', p.is_active::text, v_active::text);
      return query select 'ok'::text, p.id; return;

    when 'set_product_photo' then
      select * into p from public.products where id = v_id for update;
      if not found then return query select 'not_found'::text, null::uuid; return; end if;
      -- Only photos in our own bucket (the server builds this URL).
      if coalesce(p_data->>'image_url', '') !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/menu-photos/products/[a-zA-Z0-9-]+\.webp$' then
        return query select 'bad_input'::text, null::uuid; return;
      end if;
      update public.products set image_url = p_data->>'image_url' where id = p.id;
      insert into public.menu_change_log (changed_by, entity, entity_id, entity_name, field, old_value, new_value)
      values (p_actor, 'product', p.id, p.name, 'image_url', p.image_url, p_data->>'image_url');
      return query select 'ok'::text, p.id; return;

    when 'set_topping_price' then
      select * into t from public.toppings where id = v_id for update;
      if not found then return query select 'not_found'::text, null::uuid; return; end if;
      if t.price_kobo = v_price then return query select 'ok'::text, t.id; return; end if;
      update public.toppings set price_kobo = v_price where id = t.id;
      insert into public.menu_change_log (changed_by, entity, entity_id, entity_name, field, old_value, new_value)
      values (p_actor, 'topping', t.id, t.name, 'price_kobo', t.price_kobo::text, v_price::text);
      return query select 'ok'::text, t.id; return;

    when 'set_topping_active' then
      select * into t from public.toppings where id = v_id for update;
      if not found then return query select 'not_found'::text, null::uuid; return; end if;
      if t.is_active = v_active then return query select 'ok'::text, t.id; return; end if;
      update public.toppings set is_active = v_active where id = t.id;
      insert into public.menu_change_log (changed_by, entity, entity_id, entity_name, field, old_value, new_value)
      values (p_actor, 'topping', t.id, t.name, 'is_active', t.is_active::text, v_active::text);
      return query select 'ok'::text, t.id; return;

    else
      return query select 'unknown_action'::text, null::uuid; return;
  end case;
end;
$$;

revoke all on function public.owner_menu_change(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.owner_menu_change(uuid, text, jsonb) to service_role;
