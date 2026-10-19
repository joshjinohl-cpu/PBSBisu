-- Atomic reservation creation for the authenticated server API.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION public.create_product_reservation(
  p_user_id integer, p_product_id integer, p_quantity integer, p_pickup_date timestamptz
) RETURNS public.reservations
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE product public.products; reservation public.reservations;
BEGIN
  IF p_user_id IS NULL OR p_product_id IS NULL OR p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'A user, product, and positive quantity are required.' USING ERRCODE='22023';
  END IF;
  -- This row lock serializes competing reservations for the same product.
  SELECT * INTO product FROM public.products WHERE product_id=p_product_id FOR UPDATE;
  IF NOT FOUND OR NOT coalesce(product.is_active,false) OR product.is_deleted THEN
    RAISE EXCEPTION 'Product is not available for reservation.' USING ERRCODE='22023';
  END IF;
  IF coalesce(product.stock_quantity,0) < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock for this reservation.' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.reservations(user_id,product_id,quantity,pickup_date,status_type_id)
    VALUES(p_user_id,p_product_id,p_quantity,p_pickup_date,1) RETURNING * INTO reservation;
  UPDATE public.products SET stock_quantity=stock_quantity-p_quantity WHERE product_id=p_product_id;
  INSERT INTO public.inventory_log(product_id,quantity_change,action,performed_by)
    VALUES(p_product_id,-p_quantity,'Reservation Placed (Res ID: ' || reservation.reservation_id || ')',p_user_id);
  RETURN reservation;
END $$;
-- The app verifies its custom JWT before calling this function with the server key.
REVOKE ALL ON FUNCTION public.create_product_reservation(integer,integer,integer,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_product_reservation(integer,integer,integer,timestamptz) TO service_role;
COMMENT ON FUNCTION public.create_product_reservation(integer,integer,integer,timestamptz)
  IS 'Server-only reservation creation: product row lock, stock validation, reservation, stock decrement and inventory log in one transaction.';
NOTIFY pgrst, 'reload schema';
COMMIT;
