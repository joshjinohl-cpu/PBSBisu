-- Allow permanent deletion of a rejected customer to remove their credit rows
-- in the same database DELETE statement. Apply this migration in Supabase SQL Editor.
ALTER TABLE public.credits
  DROP CONSTRAINT IF EXISTS credits_user_id_fkey;

ALTER TABLE public.credits
  ADD CONSTRAINT credits_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES public.users(user_id)
  ON DELETE CASCADE;
