BEGIN;
DROP FUNCTION IF EXISTS public.add_product_stock(integer,integer,integer);
NOTIFY pgrst,'reload schema';
COMMIT;
