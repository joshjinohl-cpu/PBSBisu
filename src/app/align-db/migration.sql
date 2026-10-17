-- ============================================================================
-- PBS BISU Database Normalization Migration
-- Run this in Supabase Dashboard → SQL Editor
-- ⚠️ BACK UP YOUR DATABASE BEFORE RUNNING
-- ============================================================================

-- ── 1. Create status_types lookup table ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS status_types (
  status_type_id SERIAL PRIMARY KEY,
  status_name TEXT NOT NULL UNIQUE
);

INSERT INTO status_types (status_type_id, status_name) VALUES
  (1, 'pending'),
  (2, 'ready'),
  (3, 'rejected'),
  (5, 'archived'),
  (6, 'accepted'),
  (7, 'active'),
  (8, 'preparing'),
  (9, 'cancelled'),
  (12, 'checking'),
  (13, 'confirmed'),
  (14, 'delivered'),
  (15, 'paid')
ON CONFLICT (status_type_id) DO NOTHING;

-- ── 2. Create payment_methods lookup table ──────────────────────────────────
CREATE TABLE IF NOT EXISTS payment_methods (
  payment_method_id SERIAL PRIMARY KEY,
  method_name TEXT NOT NULL UNIQUE
);

INSERT INTO payment_methods (payment_method_id, method_name) VALUES
  (1, 'COD'),
  (2, 'Cash'),
  (3, 'GCASH'),
  (4, 'Maya'),
  (5, 'Credit')
ON CONFLICT (payment_method_id) DO NOTHING;

-- ── 3. Create service_categories lookup table ───────────────────────────────
CREATE TABLE IF NOT EXISTS service_categories (
  service_category_id SERIAL PRIMARY KEY,
  category_name TEXT NOT NULL UNIQUE
);

INSERT INTO service_categories (service_category_id, category_name) VALUES
  (1, 'School Supplies'),
  (2, 'Binding'),
  (3, 'Others'),
  (4, 'Printing')
ON CONFLICT (service_category_id) DO NOTHING;

-- ── 4. Add FK from auxiliary_services to service_categories ─────────────────
-- (Only if the FK doesn't already exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute src ON src.attrelid = c.conrelid AND src.attnum = c.conkey[1]
    JOIN pg_attribute dst ON dst.attrelid = c.confrelid AND dst.attnum = c.confkey[1]
    WHERE c.contype = 'f'
      AND c.conrelid = 'public.auxiliary_services'::regclass
      AND c.confrelid = 'public.service_categories'::regclass
      AND src.attname = 'service_category_id'
      AND dst.attname = 'service_category_id'
      AND cardinality(c.conkey) = 1
  ) THEN
    ALTER TABLE auxiliary_services
      ADD CONSTRAINT auxiliary_services_service_category_id_fkey
      FOREIGN KEY (service_category_id) REFERENCES service_categories(service_category_id);
  END IF;
END $$;

-- ── 5. Drop redundant order_name from orders_details ────────────────────────
ALTER TABLE orders_details DROP COLUMN IF EXISTS order_name;

-- ── 6. Drop redundant text status from reservations ─────────────────────────
ALTER TABLE reservations DROP COLUMN IF EXISTS status;

-- ── 7. Drop redundant text fields from receipts ─────────────────────────────
-- Keep these fields as receipt snapshots: the current UI and API still use them.

-- ── 8. Rename products.category_id → product_category_id ────────────────────
-- Keep products.category_id as the canonical FK column. The current app and
-- live schema use category_id; renaming it would break product create/edit.

-- ── 9. Add Foreign Keys for status_types and payment_methods ───────────────
DO $$
BEGIN
  -- orders -> status_types
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute src ON src.attrelid = c.conrelid AND src.attnum = c.conkey[1]
    JOIN pg_attribute dst ON dst.attrelid = c.confrelid AND dst.attnum = c.confkey[1]
    WHERE c.contype = 'f'
      AND c.conrelid = 'public.orders'::regclass
      AND c.confrelid = 'public.status_types'::regclass
      AND src.attname = 'status_type_id'
      AND dst.attname = 'status_type_id'
      AND cardinality(c.conkey) = 1
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT orders_status_type_id_fkey FOREIGN KEY (status_type_id) REFERENCES status_types(status_type_id);
  END IF;

  -- orders -> payment_methods
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute src ON src.attrelid = c.conrelid AND src.attnum = c.conkey[1]
    JOIN pg_attribute dst ON dst.attrelid = c.confrelid AND dst.attnum = c.confkey[1]
    WHERE c.contype = 'f'
      AND c.conrelid = 'public.orders'::regclass
      AND c.confrelid = 'public.payment_methods'::regclass
      AND src.attname = 'payment_method_id'
      AND dst.attname = 'payment_method_id'
      AND cardinality(c.conkey) = 1
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT orders_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(payment_method_id);
  END IF;

  -- service_inquiries -> status_types
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute src ON src.attrelid = c.conrelid AND src.attnum = c.conkey[1]
    JOIN pg_attribute dst ON dst.attrelid = c.confrelid AND dst.attnum = c.confkey[1]
    WHERE c.contype = 'f'
      AND c.conrelid = 'public.service_inquiries'::regclass
      AND c.confrelid = 'public.status_types'::regclass
      AND src.attname = 'status_type_id'
      AND dst.attname = 'status_type_id'
      AND cardinality(c.conkey) = 1
  ) THEN
    ALTER TABLE service_inquiries ADD CONSTRAINT service_inquiries_status_type_id_fkey FOREIGN KEY (status_type_id) REFERENCES status_types(status_type_id);
  END IF;

  -- reservations -> status_types
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute src ON src.attrelid = c.conrelid AND src.attnum = c.conkey[1]
    JOIN pg_attribute dst ON dst.attrelid = c.confrelid AND dst.attnum = c.confkey[1]
    WHERE c.contype = 'f'
      AND c.conrelid = 'public.reservations'::regclass
      AND c.confrelid = 'public.status_types'::regclass
      AND src.attname = 'status_type_id'
      AND dst.attname = 'status_type_id'
      AND cardinality(c.conkey) = 1
  ) THEN
    ALTER TABLE reservations ADD CONSTRAINT reservations_status_type_id_fkey FOREIGN KEY (status_type_id) REFERENCES status_types(status_type_id);
  END IF;

  -- (Removed credits -> products FK since credits uses product_name text field now)
END $$;

-- ── Done! ───────────────────────────────────────────────────────────────────
-- Verify by running: SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;
