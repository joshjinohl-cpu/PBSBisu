-- Run after both migrations. All fixtures and test changes are rolled back.
-- PostgreSQL sequences can advance during rolled-back inserts; gaps are normal.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
CREATE TEMP TABLE thesis_test_results(test text, result text) ON COMMIT DROP;
DO $$
DECLARE r public.reservations; n bigint; before_count bigint; before_logs bigint;
BEGIN
  IF EXISTS(SELECT 1 FROM public.users WHERE user_id IN (-2000000001,-2000000002))
    OR EXISTS(SELECT 1 FROM public.products WHERE product_id=-2000000001)
    OR EXISTS(SELECT 1 FROM public.auxiliary_services WHERE id=-2000000001)
    OR EXISTS(SELECT 1 FROM public.service_inquiries WHERE id IN (-2000000001,-2000000002))
    OR EXISTS(SELECT 1 FROM public.ratings WHERE id IN (-2000000001,-2000000002))
    OR EXISTS(SELECT 1 FROM public.receipts WHERE id=-2000000001)
    OR EXISTS(SELECT 1 FROM public.student_profiles WHERE profile_id=-2000000001)
    OR EXISTS(SELECT 1 FROM public.courses WHERE course_id=-2000000002)
    OR EXISTS(SELECT 1 FROM public.school_years WHERE school_year_id IN (-2000000001,-2000000002)) THEN
    RAISE EXCEPTION 'Fixture IDs are already occupied; choose different test IDs.';
  END IF;
  INSERT INTO public.users(user_id,email,status) VALUES(-2000000001,'db-integrity-test@invalid.example','active');
  INSERT INTO public.products(product_id,product_name,price,cost_price,stock_quantity,is_active,is_deleted)
    VALUES(-2000000001,'Temporary integrity fixture',10,2,10,true,false);
  INSERT INTO public.student_profiles(profile_id,user_id,student_id_number)
    VALUES(-2000000001,-2000000001,'TST001');
  INSERT INTO public.receipts(id,receipt_number,amount) VALUES(-2000000001,'TEMP-INTEGRITY-FIXTURE',10);
  INSERT INTO public.auxiliary_services(id,name,price) VALUES(-2000000001,'Temporary service fixture',10);
  INSERT INTO public.service_inquiries(id,user_id,service_id,quantity)
    VALUES(-2000000001,-2000000001,-2000000001,1);
  INSERT INTO public.ratings(id,user_id,service_inquiry_id,stars)
    VALUES(-2000000001,-2000000001,-2000000001,5);

  BEGIN
    UPDATE public.student_profiles SET course_id=-2000000002 WHERE profile_id=-2000000001;
    RAISE EXCEPTION 'Missing course FK enforcement';
  EXCEPTION WHEN foreign_key_violation THEN INSERT INTO thesis_test_results VALUES('Invalid student course rejected','PASS'); END;
  BEGIN
    UPDATE public.ratings SET service_inquiry_id=-2000000002 WHERE id=-2000000001;
    RAISE EXCEPTION 'Missing inquiry FK enforcement';
  EXCEPTION WHEN foreign_key_violation THEN INSERT INTO thesis_test_results VALUES('Invalid rating inquiry rejected','PASS'); END;
  BEGIN
    UPDATE public.receipts SET issued_by_id=-2000000002 WHERE id=-2000000001;
    RAISE EXCEPTION 'Missing issuer FK enforcement';
  EXCEPTION WHEN foreign_key_violation THEN INSERT INTO thesis_test_results VALUES('Invalid receipt issuer rejected','PASS'); END;
  BEGIN
    INSERT INTO public.inventory_log(product_id,quantity_change,performed_by) VALUES(-2000000001,0,-2000000002);
    RAISE EXCEPTION 'Missing inventory actor FK enforcement';
  EXCEPTION WHEN foreign_key_violation THEN INSERT INTO thesis_test_results VALUES('Invalid inventory actor rejected','PASS'); END;
  BEGIN
    UPDATE public.products SET stock_quantity=-1 WHERE product_id=-2000000001;
    RAISE EXCEPTION 'Missing stock check';
  EXCEPTION WHEN check_violation THEN INSERT INTO thesis_test_results VALUES('Negative stock rejected','PASS'); END;
  BEGIN
    UPDATE public.products SET price=-1 WHERE product_id=-2000000001;
    RAISE EXCEPTION 'Missing price check';
  EXCEPTION WHEN check_violation THEN INSERT INTO thesis_test_results VALUES('Negative price rejected','PASS'); END;
  BEGIN
    INSERT INTO public.ratings(id,user_id,service_inquiry_id,stars)
      VALUES(-2000000002,-2000000001,-2000000001,4);
    RAISE EXCEPTION 'Missing rating uniqueness';
  EXCEPTION WHEN unique_violation THEN INSERT INTO thesis_test_results VALUES('Duplicate service rating rejected','PASS'); END;

  r := public.create_product_reservation(-2000000001,-2000000001,3,now());
  SELECT stock_quantity INTO n FROM public.products WHERE product_id=-2000000001;
  IF n<>7 OR r.quantity<>3 OR r.user_id<>-2000000001 THEN RAISE EXCEPTION 'Incorrect reservation stock result'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.inventory_log WHERE product_id=-2000000001 AND quantity_change=-3 AND performed_by=-2000000001) THEN
    RAISE EXCEPTION 'Reservation inventory log was not written';
  END IF;
  INSERT INTO thesis_test_results VALUES('Reservation, stock deduction and audit log committed together','PASS');
  SELECT count(*) INTO before_count FROM public.reservations WHERE user_id=-2000000001;
  SELECT count(*) INTO before_logs FROM public.inventory_log WHERE product_id=-2000000001;
  BEGIN
    PERFORM public.create_product_reservation(-2000000001,-2000000001,8,now());
    RAISE EXCEPTION 'Over-reservation accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  SELECT stock_quantity INTO n FROM public.products WHERE product_id=-2000000001;
  IF n<>7 OR (SELECT count(*) FROM public.reservations WHERE user_id=-2000000001)<>before_count
    OR (SELECT count(*) FROM public.inventory_log WHERE product_id=-2000000001)<>before_logs THEN
    RAISE EXCEPTION 'Rejected reservation left partial changes';
  END IF;
  INSERT INTO thesis_test_results VALUES('Insufficient stock rejected without partial writes','PASS');
  BEGIN
    PERFORM public.create_product_reservation(-2000000002,-2000000001,1,now());
    RAISE EXCEPTION 'Invalid reservation user accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  SELECT stock_quantity INTO n FROM public.products WHERE product_id=-2000000001;
  IF n<>7 THEN RAISE EXCEPTION 'Failed reservation changed stock'; END IF;
  INSERT INTO thesis_test_results VALUES('Invalid reservation user leaves stock unchanged','PASS');

  INSERT INTO public.school_years(school_year_id,year_label,start_date,end_date,is_active)
    VALUES(-2000000001,'TEST-A','2090-01-01','2090-12-31',false),
          (-2000000002,'TEST-B','2091-01-01','2091-12-31',false);
  BEGIN
    UPDATE public.school_years SET is_active=true WHERE school_year_id IN (-2000000001,-2000000002);
    RAISE EXCEPTION 'Multiple active school years accepted';
  EXCEPTION WHEN unique_violation THEN INSERT INTO thesis_test_results VALUES('Multiple active school years rejected','PASS'); END;
  BEGIN
    UPDATE public.school_years SET end_date=start_date-1 WHERE school_year_id=-2000000001;
    RAISE EXCEPTION 'Reversed date range accepted';
  EXCEPTION WHEN check_violation THEN INSERT INTO thesis_test_results VALUES('Invalid date range rejected','PASS'); END;

  IF has_function_privilege('anon','public.create_product_reservation(integer,integer,integer,timestamptz)','EXECUTE')
    OR has_function_privilege('authenticated','public.create_product_reservation(integer,integer,integer,timestamptz)','EXECUTE')
    OR NOT has_function_privilege('service_role','public.create_product_reservation(integer,integer,integer,timestamptz)','EXECUTE') THEN
    RAISE EXCEPTION 'Reservation RPC privileges are incorrect';
  END IF;
  INSERT INTO thesis_test_results VALUES('Reservation RPC restricted to server role','PASS');
END $$;
-- A failed assertion aborts execution; reaching the final SELECT means every
-- assertion passed. Roll back every fixture before returning a CLI result.
ROLLBACK;
SELECT 13 AS tests_passed, 'All fixtures rolled back; no test records retained.' AS result;
