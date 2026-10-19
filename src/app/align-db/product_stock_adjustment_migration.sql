-- Add stock and its inventory audit row in one transaction.
BEGIN;

CREATE FUNCTION public.add_product_stock(p_product_id integer, p_quantity integer, p_actor integer)
RETURNS TABLE(product_id integer, previous_stock integer, added_quantity integer, current_stock integer)
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE old_stock integer;
BEGIN
  IF p_product_id IS NULL OR p_quantity IS NULL OR p_quantity <= 0 OR p_actor IS NULL THEN
    RAISE EXCEPTION 'Product, positive quantity, and actor are required.' USING ERRCODE='22023';
  END IF;

  SELECT p.stock_quantity INTO old_stock
  FROM public.products AS p
  WHERE p.product_id=p_product_id AND p.is_active IS TRUE AND NOT coalesce(p.is_deleted,false)
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active product not found.' USING ERRCODE='P0002'; END IF;
  IF old_stock > 2147483647 - p_quantity THEN
    RAISE EXCEPTION 'Stock quantity exceeds the supported limit.' USING ERRCODE='22003';
  END IF;

  UPDATE public.products SET stock_quantity=old_stock+p_quantity WHERE products.product_id=p_product_id;
  INSERT INTO public.inventory_log(product_id,quantity_change,performed_by,action)
    VALUES(p_product_id,p_quantity,p_actor,'Stock added via announcement page');

  RETURN QUERY SELECT p_product_id,old_stock,p_quantity,old_stock+p_quantity;
END $$;

REVOKE ALL ON FUNCTION public.add_product_stock(integer,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.add_product_stock(integer,integer,integer) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
