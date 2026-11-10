-- Normalize existing emails and prevent case/whitespace variants from
-- creating separate accounts for the same address.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.users
    GROUP BY lower(btrim(email))
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot normalize user emails: duplicate addresses already exist.';
  END IF;
END;
$$;

UPDATE public.users
SET email = lower(btrim(email))
WHERE email <> lower(btrim(email));

CREATE UNIQUE INDEX IF NOT EXISTS users_email_normalized_unique_idx
  ON public.users (lower(btrim(email)));

NOTIFY pgrst, 'reload schema';
COMMIT;
