-- Soft-delete orders that still have no linked customer account.
-- These remain recoverable from Trash & Archive.
BEGIN;
SET LOCAL lock_timeout = '5s';

WITH archived_orders AS (
  UPDATE public.orders
  SET is_deleted=true,
      deleted_at=coalesce(deleted_at, now())
  WHERE user_id IS NULL
    AND NOT coalesce(is_deleted, false)
  RETURNING order_id
)
SELECT count(*) AS archived_guest_orders FROM archived_orders;

COMMIT;
