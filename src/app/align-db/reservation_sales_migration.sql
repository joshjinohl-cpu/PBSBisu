-- Convert paid reservations into linked paid orders so Overview can report them
-- through its existing orders source. Apply once through Supabase SQL Editor.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS reserved_unit_price numeric;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.reservations'::regclass
      AND conname='reservations_reserved_unit_price_nonnegative'
  ) THEN
    ALTER TABLE public.reservations
      ADD CONSTRAINT reservations_reserved_unit_price_nonnegative
      CHECK (reserved_unit_price IS NULL OR reserved_unit_price >= 0) NOT VALID;
  END IF;
END $$;
ALTER TABLE public.reservations
  VALIDATE CONSTRAINT reservations_reserved_unit_price_nonnegative;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS source_reservation_id uuid
  REFERENCES public.reservations(reservation_id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS orders_source_reservation_unique
  ON public.orders(source_reservation_id)
  WHERE source_reservation_id IS NOT NULL;

INSERT INTO public.payment_methods(method_name)
VALUES ('Reservation')
ON CONFLICT (method_name) DO NOTHING;

-- Snapshot the selling price at the time the reservation is made.
CREATE OR REPLACE FUNCTION public.create_product_reservation(
  p_user_id integer, p_product_id integer, p_quantity integer, p_pickup_date timestamptz
) RETURNS public.reservations
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE product public.products; reservation public.reservations;
BEGIN
  IF p_user_id IS NULL OR p_product_id IS NULL OR p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'A user, product, and positive quantity are required.' USING ERRCODE='22023';
  END IF;
  SELECT * INTO product FROM public.products WHERE product_id=p_product_id FOR UPDATE;
  IF NOT FOUND OR NOT coalesce(product.is_active,false) OR product.is_deleted THEN
    RAISE EXCEPTION 'Product is not available for reservation.' USING ERRCODE='22023';
  END IF;
  IF coalesce(product.stock_quantity,0) < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock for this reservation.' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.reservations(user_id,product_id,quantity,pickup_date,status_type_id,reserved_unit_price)
    VALUES(p_user_id,p_product_id,p_quantity,p_pickup_date,1,product.price) RETURNING * INTO reservation;
  UPDATE public.products SET stock_quantity=stock_quantity-p_quantity WHERE product_id=p_product_id;
  INSERT INTO public.inventory_log(product_id,quantity_change,action,performed_by)
    VALUES(p_product_id,-p_quantity,'Reservation Placed (Res ID: ' || reservation.reservation_id || ')',p_user_id);
  RETURN reservation;
END $$;
REVOKE ALL ON FUNCTION public.create_product_reservation(integer,integer,integer,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_product_reservation(integer,integer,integer,timestamptz) TO service_role;

-- Create one order when a reservation becomes paid. Reversing payment cancels
-- its linked order; paying again reactivates the same order, never duplicating it.
CREATE OR REPLACE FUNCTION public.sync_reservation_paid_order()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  existing_order public.orders;
  product public.products;
  unit_price_value numeric;
  reservation_payment_method integer;
  contact_value text;
BEGIN
  IF NEW.payment_status_type_id = 15 THEN
    SELECT * INTO existing_order FROM public.orders
      WHERE source_reservation_id=NEW.reservation_id FOR UPDATE;
    IF FOUND THEN
      UPDATE public.orders SET
        status_type_id=15,
        payment_status_type_id=15,
        delivery_status=CASE WHEN NEW.status_type_id=14 THEN 'completed' ELSE 'pending_pickup' END
      WHERE order_id=existing_order.order_id;
      RETURN NEW;
    END IF;

    SELECT * INTO product FROM public.products WHERE product_id=NEW.product_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Reservation product not found.' USING ERRCODE='22023'; END IF;
    unit_price_value := coalesce(NEW.reserved_unit_price, product.price);
    IF unit_price_value IS NULL OR unit_price_value < 0 THEN
      RAISE EXCEPTION 'Reservation has no valid selling price.' USING ERRCODE='22023';
    END IF;
    SELECT user_row.contact_number INTO contact_value
      FROM public.users AS user_row WHERE user_row.user_id=NEW.user_id;
    SELECT payment_method_id INTO reservation_payment_method
      FROM public.payment_methods WHERE method_name='Reservation';

    INSERT INTO public.orders(
      user_id,total_amount,shipping_fee,payment_method_id,delivery_address,contact_number,
      payment_status_type_id,delivery_status,status_type_id,source_reservation_id
    ) VALUES (
      NEW.user_id,unit_price_value*NEW.quantity,0,reservation_payment_method,
      'BISU Candijay Campus (reservation pickup)',coalesce(contact_value,''),
      15,CASE WHEN NEW.status_type_id=14 THEN 'completed' ELSE 'pending_pickup' END,15,NEW.reservation_id
    ) RETURNING * INTO existing_order;

    INSERT INTO public.orders_details(order_id,product_id,quantity,unit_price,sub_total)
      VALUES(existing_order.order_id,NEW.product_id,NEW.quantity,unit_price_value,unit_price_value*NEW.quantity);
  ELSIF OLD.payment_status_type_id = 15 AND NEW.payment_status_type_id <> 15 THEN
    UPDATE public.orders SET status_type_id=9,payment_status_type_id=1
      WHERE source_reservation_id=NEW.reservation_id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_reservation_paid_order() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS reservations_sync_paid_order ON public.reservations;
CREATE TRIGGER reservations_sync_paid_order
  AFTER UPDATE OF payment_status_type_id, status_type_id ON public.reservations
  FOR EACH ROW
  WHEN (OLD.payment_status_type_id IS DISTINCT FROM NEW.payment_status_type_id
     OR OLD.status_type_id IS DISTINCT FROM NEW.status_type_id)
  EXECUTE FUNCTION public.sync_reservation_paid_order();

-- Convert already-paid reservations too. Older reservations without a price
-- snapshot use the current product price because their original price is unknown.
WITH reservation_orders AS (
  INSERT INTO public.orders(
    user_id,total_amount,shipping_fee,payment_method_id,delivery_address,contact_number,
    payment_status_type_id,delivery_status,status_type_id,source_reservation_id
  )
  SELECT r.user_id,coalesce(r.reserved_unit_price,p.price)*r.quantity,0,pm.payment_method_id,
    'BISU Candijay Campus (reservation pickup)',coalesce(u.contact_number,''),15,
    CASE WHEN r.status_type_id=14 THEN 'completed' ELSE 'pending_pickup' END,15,r.reservation_id
  FROM public.reservations r
  JOIN public.products p ON p.product_id=r.product_id
  JOIN public.users u ON u.user_id=r.user_id
  JOIN public.payment_methods pm ON pm.method_name='Reservation'
  WHERE r.payment_status_type_id=15 AND r.status_type_id NOT IN (3,9)
    AND NOT coalesce(r.is_deleted,false)
    AND NOT EXISTS (SELECT 1 FROM public.orders o WHERE o.source_reservation_id=r.reservation_id)
  RETURNING order_id,source_reservation_id
)
INSERT INTO public.orders_details(order_id,product_id,quantity,unit_price,sub_total)
SELECT ro.order_id,r.product_id,r.quantity,coalesce(r.reserved_unit_price,p.price),
  coalesce(r.reserved_unit_price,p.price)*r.quantity
FROM reservation_orders ro
JOIN public.reservations r ON r.reservation_id=ro.source_reservation_id
JOIN public.products p ON p.product_id=r.product_id;

NOTIFY pgrst, 'reload schema';
COMMIT;
