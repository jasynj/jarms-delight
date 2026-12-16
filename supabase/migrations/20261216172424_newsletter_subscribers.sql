-- Footer newsletter signup (decided 2026-12-16). Additive only.
-- Only the server writes here, with the secret key (app/newsletter/actions.ts).
-- No emails are sent yet: this is just the list, with the consent wording
-- each person agreed to, so we can prove consent later.

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email)) and char_length(email) between 3 and 254),
  consent_text text not null,
  source text not null default 'footer',
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz null
);

-- One row per address, whatever the capitals.
create unique index if not exists newsletter_subscribers_email_key
  on public.newsletter_subscribers (lower(email));

-- RLS on. No insert/update/delete policies at all, so the browser
-- (anon or signed-in customers) can never read or change the list.
alter table public.newsletter_subscribers enable row level security;

-- The owner (signed in to /staff) may read the list. Nothing else.
drop policy if exists "owner reads newsletter subscribers" on public.newsletter_subscribers;
create policy "owner reads newsletter subscribers" on public.newsletter_subscribers
  for select to authenticated using ((select private.is_owner()));
