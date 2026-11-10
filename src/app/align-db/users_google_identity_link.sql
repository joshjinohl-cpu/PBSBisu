-- Bind a verified Google identity to one existing PBS account without exposing
-- the mapping through the public users table.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.user_google_identities (
  user_id integer PRIMARY KEY
    REFERENCES public.users (user_id) ON DELETE CASCADE,
  google_auth_user_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_google_identities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_google_identities FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_google_identities TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
