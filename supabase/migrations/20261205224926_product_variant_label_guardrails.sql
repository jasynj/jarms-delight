-- Tidy every size label before it is saved: trim ends, collapse inner spaces.
create or replace function private.normalize_variant_label()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.label := regexp_replace(btrim(new.label), '\s+', ' ', 'g');
  return new;
end;
$$;

create trigger product_variants_normalize_label
before insert or update of label on public.product_variants
for each row execute function private.normalize_variant_label();

-- A label can't be empty.
alter table public.product_variants
  add constraint product_variants_label_not_blank check (btrim(label) <> '');

-- One product can't have the same size twice ("500 ml" and "500 ML" count as the same).
create unique index product_variants_product_label_unique
  on public.product_variants (product_id, lower(label));
