-- Remove the unused legacy role column after application code stops reading it.
-- Refuses to discard any non-null values and uses no CASCADE, so database
-- dependencies cause a safe failure instead of being dropped implicitly.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.users
    WHERE role_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Cannot drop users.role_id: non-null values remain.';
  END IF;
END;
$$;

ALTER TABLE public.users DROP COLUMN IF EXISTS role_id;

NOTIFY pgrst, 'reload schema';
COMMIT;
