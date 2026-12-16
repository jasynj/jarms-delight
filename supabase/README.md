# Database migrations

`migrations/` holds every change applied to the live Supabase database, one file per change.

- **History matches the live database.** Each file is named with the version Supabase recorded for it (`supabase_migrations.schema_migrations`), so the Supabase CLI sees the same list here and there. No two files share a version.
- The 9 November 2026 files (products through `product_variant_label_guardrails`) were restored on 16 Dec 2026 from the SQL Supabase stored when they ran, byte for byte.
- Later files can differ from the stored SQL in comments and formatting. The schema comparison below will confirm nothing else drifted.
- New changes: add a new file, never edit one that has been applied. Additive only; anything destructive needs Jason's OK.

## Still to do before launch

The files alone can't rebuild a fresh database yet. Some setup was run by hand, outside migrations:

- the `private` schema and its helpers (`private.is_staff()`, `private.is_owner()`, moved there from `public`), and any other hand-run changes;
- the starting data: menu (products, sizes, toppings), delivery zones and areas, pickup places, store hours.

Plan, using the Supabase CLI (and Docker for `supabase start`):

1. Compare the live schema with a fresh database built from these files (`supabase db diff` against a linked project).
2. Save the difference as one catch-up migration.
3. Add `seed.sql` with the starting data only. No orders, customers or staff accounts.
4. Check that `supabase start` builds a working copy from scratch.
