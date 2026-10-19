-- Additive Batch B migration. Test on an isolated database before deployment.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE FUNCTION public.manage_reservation(p_id uuid, p_action text, p_changes jsonb, p_actor integer)
RETURNS public.reservations LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  old_row public.reservations;
  new_row public.reservations;
  product public.products;
  old_allocated boolean;
  new_allocated boolean;
  delta integer;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('update','delete','restore') OR p_actor IS NULL THEN
    RAISE EXCEPTION 'Invalid reservation action.' USING ERRCODE='22023';
  END IF;
  SELECT * INTO old_row FROM public.reservations WHERE reservation_id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reservation not found.' USING ERRCODE='P0002'; END IF;
  new_row := old_row;
  IF p_action='update' THEN
    IF coalesce(old_row.is_deleted,false) THEN
      RAISE EXCEPTION 'Restore this reservation before updating it.' USING ERRCODE='22023';
    END IF;
    IF p_changes ? 'status_type_id' THEN new_row.status_type_id := (p_changes->>'status_type_id')::integer; END IF;
    IF p_changes ? 'payment_status_type_id' THEN
      new_row.payment_status_type_id := (p_changes->>'payment_status_type_id')::integer;
      IF new_row.payment_status_type_id IS NULL OR new_row.payment_status_type_id NOT IN (1,15) THEN
        RAISE EXCEPTION 'Invalid payment status.' USING ERRCODE='22023';
      END IF;
    END IF;
    IF p_changes ? 'admin_schedule' THEN new_row.admin_schedule := p_changes->>'admin_schedule'; END IF;
  ELSIF p_action='delete' THEN
    new_row.is_deleted := true;
    new_row.deleted_at := coalesce(old_row.deleted_at,now());
  ELSE
    new_row.is_deleted := false;
    new_row.deleted_at := NULL;
  END IF;
  -- Unknown historical statuses require review rather than guessing stock ownership.
  IF old_row.status_type_id IS NULL OR old_row.status_type_id NOT IN (1,4,3,6,9,14)
     OR new_row.status_type_id IS NULL OR new_row.status_type_id NOT IN (1,4,3,6,9,14) THEN
    RAISE EXCEPTION 'Reservation status requires review.' USING ERRCODE='22023';
  END IF;
  IF old_row.status_type_id=14 AND new_row.status_type_id<>14 THEN
    RAISE EXCEPTION 'A claimed reservation cannot change status.' USING ERRCODE='22023';
  END IF;
  IF new_row.status_type_id=14 AND old_row.status_type_id NOT IN (1,4,6,14) THEN
    RAISE EXCEPTION 'Reactivate this reservation before claiming it.' USING ERRCODE='22023';
  END IF;
  -- Claimed units stay sold even when the historical reservation is archived.
  old_allocated := old_row.status_type_id=14 OR
    (NOT coalesce(old_row.is_deleted,false) AND old_row.status_type_id IN (1,4,6));
  new_allocated := new_row.status_type_id=14 OR
    (NOT coalesce(new_row.is_deleted,false) AND new_row.status_type_id IN (1,4,6));
  delta := (old_allocated::integer-new_allocated::integer)*old_row.quantity;
  IF delta<>0 THEN
    SELECT * INTO product FROM public.products WHERE product_id=old_row.product_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product not found.' USING ERRCODE='22023'; END IF;
    IF delta<0 AND (NOT coalesce(product.is_active,false) OR coalesce(product.is_deleted,false)
       OR coalesce(product.stock_quantity,0)+delta<0) THEN
      RAISE EXCEPTION 'Product unavailable or insufficient stock to restore this reservation.' USING ERRCODE='22023';
    END IF;
    UPDATE public.products SET stock_quantity=coalesce(stock_quantity,0)+delta WHERE product_id=old_row.product_id;
    INSERT INTO public.inventory_log(product_id,quantity_change,action,performed_by)
      VALUES(old_row.product_id,delta,'Reservation ' || p_action || ' (Res ID: ' || p_id || ')',p_actor);
  END IF;
  UPDATE public.reservations SET status_type_id=new_row.status_type_id,
    payment_status_type_id=new_row.payment_status_type_id,admin_schedule=new_row.admin_schedule,
    is_deleted=new_row.is_deleted,deleted_at=new_row.deleted_at
    WHERE reservation_id=p_id RETURNING * INTO new_row;
  RETURN new_row;
END $$;
REVOKE ALL ON FUNCTION public.manage_reservation(uuid,text,jsonb,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_reservation(uuid,text,jsonb,integer) TO service_role;

CREATE FUNCTION public.save_school_year(p_id integer, p_changes jsonb)
RETURNS public.school_years LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE result public.school_years;
BEGIN
  -- Serializes activation, including concurrent creation when no rows exist yet.
  LOCK TABLE public.school_years IN SHARE ROW EXCLUSIVE MODE;
  IF p_id IS NOT NULL THEN
    SELECT * INTO result FROM public.school_years WHERE school_year_id=p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'School year not found.' USING ERRCODE='P0002'; END IF;
  ELSE
    result.is_active := false;
  END IF;
  IF p_changes ? 'year_label' THEN result.year_label := p_changes->>'year_label'; END IF;
  IF p_changes ? 'start_date' THEN result.start_date := nullif(p_changes->>'start_date','')::date; END IF;
  IF p_changes ? 'end_date' THEN result.end_date := nullif(p_changes->>'end_date','')::date; END IF;
  IF p_changes ? 'is_active' THEN result.is_active := (p_changes->>'is_active')::boolean; END IF;
  IF nullif(btrim(result.year_label),'') IS NULL OR result.is_active IS NULL THEN
    RAISE EXCEPTION 'School year label and active flag are required.' USING ERRCODE='22023';
  END IF;
  IF result.is_active THEN
    UPDATE public.school_years SET is_active=false WHERE is_active AND (p_id IS NULL OR school_year_id<>p_id);
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.school_years(year_label,start_date,end_date,is_active)
      VALUES(result.year_label,result.start_date,result.end_date,result.is_active) RETURNING * INTO result;
  ELSE
    UPDATE public.school_years SET year_label=result.year_label,start_date=result.start_date,
      end_date=result.end_date,is_active=result.is_active WHERE school_year_id=p_id RETURNING * INTO result;
  END IF;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_school_year(integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_school_year(integer,jsonb) TO service_role;

-- Preserve the existing delete feature, but detach references and delete atomically.
CREATE FUNCTION public.delete_school_year(p_id integer)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  LOCK TABLE public.school_years IN SHARE ROW EXCLUSIVE MODE;
  PERFORM 1 FROM public.school_years WHERE school_year_id=p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.credits SET school_year_id=NULL WHERE school_year_id=p_id;
  UPDATE public.cutoffs SET school_year_id=NULL WHERE school_year_id=p_id;
  DELETE FROM public.school_years WHERE school_year_id=p_id;
END $$;
REVOKE ALL ON FUNCTION public.delete_school_year(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delete_school_year(integer) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
