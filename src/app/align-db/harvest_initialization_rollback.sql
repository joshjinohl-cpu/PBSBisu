-- Revert its API caller first. No stock changes are undone by removing this function.
BEGIN;
DROP FUNCTION public.initialize_harvest_stock(integer);
NOTIFY pgrst,'reload schema';
COMMIT;
