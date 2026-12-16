create policy "Anyone can read active products"
  on public.products
  for select
  to anon, authenticated
  using (is_active);

create policy "Anyone can read active sizes of active products"
  on public.product_variants
  for select
  to anon, authenticated
  using (
    is_active
    and exists (
      select 1 from public.products p
      where p.id = product_id and p.is_active
    )
  );
