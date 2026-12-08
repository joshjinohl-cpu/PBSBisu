-- Pickup dates are assigned by staff only after a reservation is approved.
-- Make the request-time pickup_date nullable for pending reservations.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.reservations
  ALTER COLUMN pickup_date DROP NOT NULL;

COMMIT;
