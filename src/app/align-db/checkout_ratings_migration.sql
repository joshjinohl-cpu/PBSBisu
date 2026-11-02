-- Additive functions; no existing business rows are changed.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE public.checkout_requests (
  request_id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public.users(user_id),
  payload jsonb NOT NULL,
  order_id bigint REFERENCES public.orders(order_id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX checkout_requests_user_idx ON public.checkout_requests(user_id);
CREATE INDEX checkout_requests_order_idx ON public.checkout_requests(order_id);
ALTER TABLE public.checkout_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.checkout_requests FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.checkout_requests TO service_role;

CREATE FUNCTION public.checkout_order(p_user integer,p_request uuid,p_payload jsonb)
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
     OR nullif(btrim(p_payload->>'delivery_address'),'') IS NULL THEN
    RAISE EXCEPTION 'Invalid payment or delivery details.' USING ERRCODE='22023';
  END IF;
  -- A unique request serializes retries; a failed transaction removes its request row too.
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
  -- Aggregate duplicates and lock products in a consistent order to avoid overselling/deadlocks.
  FOR item IN SELECT (x->>'product_id')::integer AS id,sum((x->>'quantity')::integer)::integer AS qty
      FROM jsonb_array_elements(p_payload->'items') x GROUP BY 1 ORDER BY 1 LOOP
    SELECT * INTO product FROM public.products WHERE product_id=item.id FOR UPDATE;
    IF NOT FOUND OR NOT coalesce(product.is_active,false) OR coalesce(product.is_deleted,false)
       OR product.price IS NULL OR product.price<0 OR coalesce(product.stock_quantity,0)<item.qty
       OR product.expiration_date<CURRENT_DATE THEN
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

CREATE FUNCTION public.submit_rating(p_user integer,p_order integer,p_inquiry integer,p_stars integer,p_comment text)
RETURNS public.ratings LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE result public.ratings;
BEGIN
  IF p_user IS NULL OR p_stars IS NULL OR p_stars NOT BETWEEN 1 AND 5
    OR num_nonnulls(p_order,p_inquiry)<>1 OR length(coalesce(p_comment,''))>2000 THEN
    RAISE EXCEPTION 'Supply one transaction and a rating from 1 to 5.' USING ERRCODE='22023';
  END IF;
  IF p_order IS NOT NULL THEN
    PERFORM 1 FROM public.orders WHERE order_id=p_order AND user_id=p_user
      AND NOT coalesce(is_deleted,false) AND status_type_id IN (14,15) FOR SHARE;
  ELSE
    PERFORM 1 FROM public.service_inquiries WHERE id=p_inquiry AND user_id=p_user
      AND NOT coalesce(is_deleted,false) AND status_type_id=6 FOR SHARE;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only your completed transactions can be rated.' USING ERRCODE='42501'; END IF;
  INSERT INTO public.ratings(user_id,order_id,service_inquiry_id,stars,comment)
    VALUES(p_user,p_order,p_inquiry,p_stars,coalesce(p_comment,'')) RETURNING * INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.submit_rating(integer,integer,integer,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_rating(integer,integer,integer,integer,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
