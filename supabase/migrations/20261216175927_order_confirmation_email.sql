-- Order confirmation email (decided 2026-12-16). Additive only.
-- Set by the server the moment it takes the job of sending the email, with a
-- single "update ... where confirmation_email_sent_at is null", so the verify
-- callback and the Paystack webhook can never both send it.
alter table public.orders add column if not exists confirmation_email_sent_at timestamptz;
