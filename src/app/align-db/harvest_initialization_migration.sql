-- A sold-out product must not be replenished by rendering a catalog page.
-- Automatic initialization is limited to products with no inventory history.
BEGIN;
CREATE FUNCTION public.initialize_harvest_stock(p_actor integer)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE product public.products; announcement public.announcements; affected integer:=0;
BEGIN
  IF p_actor IS NULL THEN RAISE EXCEPTION 'Actor required.' USING ERRCODE='22023'; END IF;
  FOR product IN SELECT * FROM public.products WHERE stock_quantity=0 AND is_active AND NOT coalesce(is_deleted,false)
    ORDER BY product_id FOR UPDATE LOOP
    IF EXISTS(SELECT 1 FROM public.inventory_log WHERE product_id=product.product_id)
      OR EXISTS(SELECT 1 FROM public.orders_details WHERE product_id=product.product_id)
      OR EXISTS(SELECT 1 FROM public.reservations WHERE product_id=product.product_id) THEN CONTINUE; END IF;
    SELECT * INTO announcement FROM public.announcements WHERE product_id=product.product_id
      AND NOT coalesce(is_deleted,false) AND available_date<=CURRENT_DATE AND max_reservation_limit>0
      ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
    IF FOUND THEN
      UPDATE public.products SET stock_quantity=announcement.max_reservation_limit WHERE product_id=product.product_id;
      INSERT INTO public.inventory_log(product_id,quantity_change,performed_by,action)
        VALUES(product.product_id,announcement.max_reservation_limit,p_actor,'Initial harvest stock (' || announcement.announcement_id || ')');
      affected:=affected+1;
    END IF;
  END LOOP;
  RETURN affected;
END $$;
REVOKE ALL ON FUNCTION public.initialize_harvest_stock(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_harvest_stock(integer) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
