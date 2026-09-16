-- ============================================================================
-- PBS BISU Inventory Financial Tracking Migration
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================================

-- Add cost_price column to products table for profit calculation
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'cost_price'
  ) THEN
    ALTER TABLE products ADD COLUMN cost_price NUMERIC DEFAULT 0;
  END IF;
END $$;
