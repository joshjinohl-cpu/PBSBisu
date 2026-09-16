-- ============================================================================
-- PBS BISU Delivery Feature Migration
-- Run this in Supabase Dashboard → SQL Editor
-- ⚠️ BACK UP YOUR DATABASE BEFORE RUNNING
-- ============================================================================

-- 1. Add shipping_fee column to orders table (defaults to 0, numeric)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'shipping_fee'
  ) THEN
    ALTER TABLE orders ADD COLUMN shipping_fee NUMERIC DEFAULT 0;
  END IF;
END $$;

-- 2. Add delivery_settings JSONB column to the global settings table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'settings' AND column_name = 'delivery'
  ) THEN
    ALTER TABLE settings ADD COLUMN delivery JSONB DEFAULT '{"fee": 50, "policy": "Free pickup is available. Delivery will incur a fixed fee. Delivery times depend on your location within campus vicinity.", "enabled": false}';
  END IF;
END $$;

-- Verify columns
SELECT table_name, column_name, data_type 
FROM information_schema.columns 
WHERE table_name IN ('orders', 'settings') AND column_name IN ('shipping_fee', 'delivery');
