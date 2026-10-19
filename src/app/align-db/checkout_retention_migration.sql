-- Preserve the existing permanent-customer-delete behavior for internal retry records.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.checkout_requests DROP CONSTRAINT checkout_requests_user_id_fkey;
ALTER TABLE public.checkout_requests ADD CONSTRAINT checkout_requests_user_id_fkey
  FOREIGN KEY(user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;
COMMIT;
