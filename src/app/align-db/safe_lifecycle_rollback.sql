-- Only after reverting the API callers. Does not undo committed business operations.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP FUNCTION public.manage_reservation(uuid,text,jsonb,integer);
DROP FUNCTION public.save_school_year(integer,jsonb);
DROP FUNCTION public.delete_school_year(integer);
NOTIFY pgrst, 'reload schema';
COMMIT;
