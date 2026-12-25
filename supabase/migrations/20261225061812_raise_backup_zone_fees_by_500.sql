-- Jason, 25 Dec 2026: add N500 to every backup (zone) delivery fee.
-- Still provisional: to be checked against Chowdeck Relay prices before launch.
-- Explicit values (kobo), so running this on a rebuilt database gives the same result.
-- Zone 8 stays null (price on WhatsApp).
update public.delivery_zones z
set fee_kobo = v.fee_kobo
from (values
  ('Zone 1', 250000),
  ('Zone 2', 300000),
  ('Zone 3', 400000),
  ('Zone 4', 500000),
  ('Zone 5', 600000),
  ('Zone 6', 700000),
  ('Zone 7', 850000)
) as v(name, fee_kobo)
where z.name = v.name;
