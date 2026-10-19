-- service_inquiries has no soft-delete column; preserve its existing accepted-status eligibility.
BEGIN;
CREATE OR REPLACE FUNCTION public.submit_rating(p_user integer,p_order integer,p_inquiry integer,p_stars integer,p_comment text)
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
      AND status_type_id=6 FOR SHARE;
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
