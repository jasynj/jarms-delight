-- Store each size's URL name (e.g. "parfait-330-ml") so renaming a size label
-- no longer breaks old links. Backfilled with the rule the app used, so every
-- current link keeps working. (Copy of the migration applied in Supabase.)

alter table public.product_variants add column slug text;

update public.product_variants v
set slug = trim(both '-' from regexp_replace(lower(p.name || ' ' || v.label), '[^a-z0-9]+', '-', 'g'))
from public.products p
where p.id = v.product_id;

alter table public.product_variants
  alter column slug set not null,
  add constraint product_variants_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add constraint product_variants_slug_unique unique (slug);

-- Set once on INSERT from product name + (already tidied) label; never regenerated on rename.
create or replace function private.set_variant_slug()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.slug is null or btrim(new.slug) = '' then
    select trim(both '-' from regexp_replace(lower(p.name || ' ' || new.label), '[^a-z0-9]+', '-', 'g'))
      into new.slug from public.products p where p.id = new.product_id;
  end if;
  return new;
end;
$$;

-- Trigger names fire alphabetically: "..._normalize_label" runs before "..._set_slug".
create trigger product_variants_set_slug
before insert on public.product_variants
for each row execute function private.set_variant_slug();
