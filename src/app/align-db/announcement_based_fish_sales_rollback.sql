-- Roll back the fish announcement purchasing enforcement migration.
-- This removes the index, function and triggers created by that migration.
BEGIN;
SET LOCAL lock_timeout='5s';

DROP TRIGGER IF EXISTS enforce_fish_announcement_order ON public.orders_details;
DROP TRIGGER IF EXISTS enforce_fish_announcement_reservation ON public.reservations;
DROP FUNCTION IF EXISTS public.enforce_announcement_for_fish_purchase();
DROP INDEX IF EXISTS public.idx_announcements_published_harvest_product;

NOTIFY pgrst,'reload schema';
COMMIT;
