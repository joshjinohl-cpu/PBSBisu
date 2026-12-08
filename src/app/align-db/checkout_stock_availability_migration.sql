-- Allow checkout when a product is active and has sufficient stock.
-- Harvest scheduling controls fish availability; the legacy expiration_date
-- field must not block a stocked catalog item from checkout.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.checkout_order(p_user integer,p_request uuid,p_payload jsonb)
RETURNS public.orders LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
  previous public.checkout_requests; result public.orders; product public.products;
  item record; contact text; delivery jsonb; fee numeric:=0; total numeric:=0;
  quantity_sum integer:=0; names text:=''; method integer; delivery_method text;
BEGIN
  IF p_user IS NULL OR p_request IS NULL OR jsonb_typeof(p_payload->'items') IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_payload->'items') NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'A nonempty cart and request ID are required.' USING ERRCODE='22023';
  END IF;
  method := CASE p_payload->>'payment_method' WHEN 'CASH' THEN 2 WHEN 'GCASH' THEN 3 WHEN 'CREDIT' THEN 5 WHEN 'COD' THEN 1 END;
  delivery_method := p_payload->>'delivery_method';
  IF method IS NULL OR delivery_method IS NULL OR delivery_method NOT IN ('PICKUP','DELIVERY')
     OR nullif(btrim(p_payload->>'delivery_address'),'') IS NULL
     OR length(coalesce(p_payload->>'reference_number',''))>120 THEN
    RAISE EXCEPTION 'Invalid payment, delivery, or reference details.' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.checkout_requests(request_id,user_id,payload) VALUES(p_request,p_user,p_payload) ON CONFLICT DO NOTHING;
  SELECT * INTO previous FROM public.checkout_requests WHERE request_id=p_request FOR UPDATE;
  IF previous.user_id<>p_user OR previous.payload<>p_payload THEN
    RAISE EXCEPTION 'Checkout request does not match the original submission.' USING ERRCODE='22023';
  END IF;
  IF previous.order_id IS NOT NULL THEN
    SELECT * INTO result FROM public.orders WHERE order_id=previous.order_id;
    RETURN result;
  END IF;
  SELECT contact_number INTO contact FROM public.users WHERE user_id=p_user AND deleted_at IS NULL FOR SHARE;
  IF NOT FOUND OR nullif(btrim(contact),'') IS NULL THEN
    RAISE EXCEPTION 'Complete your contact number before checkout.' USING ERRCODE='22023';
  END IF;
  SELECT settings.delivery INTO delivery FROM public.settings WHERE id=1 FOR SHARE;
  IF delivery_method='DELIVERY' THEN
    IF NOT coalesce((delivery->>'enabled')::boolean,false) THEN
      RAISE EXCEPTION 'Delivery is currently unavailable.' USING ERRCODE='22023';
    END IF;
    fee := coalesce((delivery->>'fee')::numeric,0);
    IF fee<0 THEN RAISE EXCEPTION 'Invalid delivery fee.' USING ERRCODE='22023'; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_payload->'items') x
    WHERE jsonb_typeof(x->'product_id') IS DISTINCT FROM 'number' OR jsonb_typeof(x->'quantity') IS DISTINCT FROM 'number'
      OR (x->>'product_id')::numeric<1 OR (x->>'product_id')::numeric<>trunc((x->>'product_id')::numeric)
      OR (x->>'quantity')::numeric NOT BETWEEN 1 AND 100000 OR (x->>'quantity')::numeric<>trunc((x->>'quantity')::numeric)) THEN
    RAISE EXCEPTION 'Invalid cart quantities or products.' USING ERRCODE='22023';
  END IF;
  FOR item IN SELECT (x->>'product_id')::integer AS id,sum((x->>'quantity')::integer)::integer AS qty
      FROM jsonb_array_elements(p_payload->'items') x GROUP BY 1 ORDER BY 1 LOOP
    SELECT * INTO product FROM public.products WHERE product_id=item.id FOR UPDATE;
    IF NOT FOUND OR NOT coalesce(product.is_active,false) OR coalesce(product.is_deleted,false)
       OR product.price IS NULL OR product.price<0 OR coalesce(product.stock_quantity,0)<item.qty THEN
      RAISE EXCEPTION 'A product is unavailable or has insufficient stock. Refresh the cart.' USING ERRCODE='22023';
    END IF;
    IF delivery_method='DELIVERY' AND NOT EXISTS(SELECT 1 FROM public.product_category
      WHERE product_category_id=product.category_id AND lower(category_name) IN ('fish product','fresh fish')) THEN
      RAISE EXCEPTION 'These products are available for pickup only.' USING ERRCODE='22023';
    END IF;
    total := total+product.price*item.qty;
    quantity_sum := quantity_sum+item.qty;
    names := concat_ws(', ',nullif(names,''),product.product_name || ' x' || item.qty);
  END LOOP;
  total := total+fee;
  IF (p_payload->>'expected_total')::numeric IS NULL OR round((p_payload->>'expected_total')::numeric,2)<>round(total,2) THEN
    RAISE EXCEPTION 'Prices or delivery fees changed. Refresh the cart before ordering.' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.orders(user_id,total_amount,shipping_fee,payment_method_id,reference_number,
    delivery_address,contact_number,payment_status_type_id,delivery_status,status_type_id)
  VALUES(p_user,total,fee,method,nullif(btrim(p_payload->>'reference_number'),''),p_payload->>'delivery_address',contact,
    CASE WHEN method=3 THEN 12 ELSE 1 END,CASE WHEN delivery_method='DELIVERY' THEN 'pending_delivery' ELSE 'pending_pickup' END,1)
  RETURNING * INTO result;
  FOR item IN SELECT (x->>'product_id')::integer AS id,sum((x->>'quantity')::integer)::integer AS qty
      FROM jsonb_array_elements(p_payload->'items') x GROUP BY 1 ORDER BY 1 LOOP
    SELECT * INTO product FROM public.products WHERE product_id=item.id;
    INSERT INTO public.orders_details(order_id,product_id,quantity,unit_price,sub_total)
      VALUES(result.order_id,item.id,item.qty,product.price,product.price*item.qty);
    UPDATE public.products SET stock_quantity=stock_quantity-item.qty WHERE product_id=item.id;
    INSERT INTO public.inventory_log(product_id,quantity_change,order_id,performed_by,action)
      VALUES(item.id,-item.qty,result.order_id,p_user,'Order Placement (ID: ' || result.order_id || ')');
    UPDATE public.announcements SET max_reservation_limit=greatest(0,max_reservation_limit-item.qty)
      WHERE announcement_id=(SELECT announcement_id FROM public.announcements WHERE product_id=item.id
        AND NOT coalesce(is_deleted,false) AND max_reservation_limit IS NOT NULL ORDER BY created_at DESC LIMIT 1);
  END LOOP;
  IF method=5 THEN
    INSERT INTO public.credits(user_id,order_id,total_amount,product_name,quantity,unit,unit_price,amount_paid,is_paid,notes)
      VALUES(p_user,result.order_id,total,names,quantity_sum,'pcs',NULL,0,false,'Credit order placed via checkout.');
  END IF;
  UPDATE public.checkout_requests SET order_id=result.order_id WHERE request_id=p_request;
  RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.checkout_order(integer,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.checkout_order(integer,uuid,jsonb) TO service_role;
COMMIT;
