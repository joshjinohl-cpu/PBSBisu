-- PBS BISU: additive integrity hardening, reviewed against the live public schema.
-- Apply with the CLI db query command, not db push (no migration baseline exists).
-- No business rows or legacy columns are deleted. Existing app FK names are kept.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Add missing relationships only when an equivalent single-column FK is absent.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('student_profiles', 'course_id', 'courses', 'course_id', 'student_profiles_course_id_fkey'),
    ('ratings', 'service_inquiry_id', 'service_inquiries', 'id', 'ratings_service_inquiry_id_fkey'),
    ('receipts', 'issued_by_id', 'users', 'user_id', 'receipts_issued_by_id_fkey'),
    ('inventory_log', 'performed_by', 'users', 'user_id', 'inventory_log_performed_by_fkey')
  ) AS relationships(src, col, dst, dst_col, constraint_name)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
      JOIN pg_attribute b ON b.attrelid=c.confrelid AND b.attnum=c.confkey[1]
      WHERE c.contype='f' AND c.conrelid=to_regclass('public.' || r.src)
        AND c.confrelid=to_regclass('public.' || r.dst)
        AND cardinality(c.conkey)=1 AND a.attname=r.col AND b.attname=r.dst_col
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I (%I) ON DELETE SET NULL NOT VALID',
        r.src, r.constraint_name, r.col, r.dst, r.dst_col);
      EXECUTE format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', r.src, r.constraint_name);
    END IF;
  END LOOP;
END $$;

-- Keep fk_orders_customer: existing receipt/order queries explicitly use this name.
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS fk_orders_user;
-- UNIQUE(username) already provides the same leading-column lookup index.
DROP INDEX IF EXISTS public.idx_users_username;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('products','products_stock_nonnegative','stock_quantity >= 0'),
    ('products','products_price_nonnegative','price >= 0'),
    ('products','products_cost_nonnegative','cost_price >= 0'),
    ('auxiliary_services','auxiliary_services_price_nonnegative','price >= 0'),
    ('orders','orders_total_nonnegative','total_amount >= 0'),
    ('orders','orders_shipping_nonnegative','shipping_fee >= 0'),
    ('orders_details','orders_details_quantity_positive','quantity > 0'),
    ('orders_details','orders_details_price_nonnegative','unit_price >= 0'),
    ('orders_details','orders_details_subtotal_nonnegative','sub_total >= 0'),
    ('credits','credits_amount_paid_nonnegative','amount_paid >= 0'),
    ('credits','credits_total_nonnegative','total_amount >= 0'),
    ('credits','credits_quantity_nonnegative','quantity >= 0'),
    ('credits','credits_price_nonnegative','unit_price >= 0'),
    ('receipts','receipts_amount_nonnegative','amount >= 0'),
    ('service_inquiries','service_inquiries_quantity_positive','quantity > 0'),
    ('cutoffs','cutoffs_date_range_valid','end_date >= start_date'),
    ('school_years','school_years_date_range_valid','end_date >= start_date')
  ) AS checks(table_name, constraint_name, expression)
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.' || r.table_name) AND conname=r.constraint_name) THEN
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (%s) NOT VALID',r.table_name,r.constraint_name,r.expression);
    END IF;
    EXECUTE format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I',r.table_name,r.constraint_name);
  END LOOP;
END $$;

-- Enforce duplicate protection in PostgreSQL, including simultaneous submissions.
CREATE UNIQUE INDEX IF NOT EXISTS ratings_user_order_unique
  ON public.ratings(user_id, order_id) WHERE order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ratings_user_inquiry_unique
  ON public.ratings(user_id, service_inquiry_id) WHERE service_inquiry_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS school_years_one_active
  ON public.school_years(is_active) WHERE is_active IS TRUE;

-- Add an index to FK columns without an existing nonpartial leading-column index.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT DISTINCT c.conrelid, t.relname AS table_name, a.attname AS column_name, a.attnum
    FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid
    JOIN pg_namespace n ON n.oid=t.relnamespace
    JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
    WHERE n.nspname='public' AND c.contype='f' AND cardinality(c.conkey)=1
      AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid=c.conrelid
        AND i.indisvalid AND i.indisready AND i.indpred IS NULL AND i.indkey[0]=a.attnum)
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (%I)',
      'idx_fk_' || r.table_name || '_' || r.column_name, r.table_name, r.column_name);
  END LOOP;
END $$;

COMMENT ON COLUMN public.users.user_role_id IS 'Canonical account role; references user_roles. Application authorization resolves this relationship.';
COMMENT ON COLUMN public.users.role_id IS 'Legacy unused role field. Retained for compatibility; use user_role_id. Not a second source of authorization.';
COMMENT ON COLUMN public.receipts.issued_by_id IS 'Canonical receipt issuer in public.users; populated by the authenticated server API.';
COMMENT ON COLUMN public.receipts.issued_by IS 'Legacy UUID issuer field. Current public.users identifiers are integers; use issued_by_id.';
COMMENT ON COLUMN public.receipts.customer_name IS 'Historical receipt snapshot; intentionally retained when customer details change.';
COMMENT ON COLUMN public.receipts.items_summary IS 'Historical receipt line summary; intentionally retained for audit and reprinting.';
COMMENT ON COLUMN public.receipts.payment_method IS 'Historical payment method snapshot at issuance.';
COMMENT ON COLUMN public.orders_details.unit_price IS 'Historical unit selling price at checkout; never recompute from the current product price.';
COMMENT ON COLUMN public.orders_details.order_name IS 'Legacy display field. Current UI derives product labels from line items; retained pending archival review.';
COMMENT ON COLUMN public.orders.delivery_status IS 'Current app delivery state text. Reconcile with delivery_status_id before migrating either representation.';
COMMENT ON COLUMN public.credits.product_name IS 'Credit item description snapshot; standalone/manual credits need not identify a catalog product.';

-- Advance lagging owned sequences under table locks; never move a sequence backward.
-- ALTER SEQUENCE RESTART participates in this transaction (unlike setval).
DO $$
DECLARE r record; seq_name text; sequence_value bigint; sequence_called boolean; max_id bigint;
BEGIN
  FOR r IN
    SELECT t.relname AS table_name, a.attname AS column_name
    FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace
    JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum>0 AND NOT a.attisdropped
    WHERE n.nspname='public' AND t.relkind='r'
      AND pg_get_serial_sequence(format('public.%I',t.relname),a.attname) IS NOT NULL
    ORDER BY t.relname,a.attname
  LOOP
    seq_name := pg_get_serial_sequence(format('public.%I',r.table_name),r.column_name);
    EXECUTE format('LOCK TABLE public.%I IN SHARE ROW EXCLUSIVE MODE',r.table_name);
    EXECUTE format('SELECT max(%I) FROM public.%I',r.column_name,r.table_name) INTO max_id;
    EXECUTE format('SELECT last_value,is_called FROM %s',seq_name) INTO sequence_value,sequence_called;
    IF max_id IS NOT NULL AND (max_id > sequence_value OR (max_id = sequence_value AND NOT sequence_called)) THEN
      EXECUTE format('ALTER SEQUENCE %s RESTART WITH %s',seq_name,max_id+1);
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
