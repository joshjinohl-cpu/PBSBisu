-- Revert app callers first. Keep retry records to avoid losing committed-order history.
BEGIN;
DROP FUNCTION public.checkout_order(integer,uuid,jsonb);
DROP FUNCTION public.submit_rating(integer,integer,integer,integer,text);
NOTIFY pgrst,'reload schema';
COMMIT;
