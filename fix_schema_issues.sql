-- SQL to fix multiple schema issues
-- Run this in your Supabase SQL Editor

-- 1. Fix Credits table (if not already fixed)
ALTER TABLE public.credits 
ADD COLUMN IF NOT EXISTS product_name TEXT,
ADD COLUMN IF NOT EXISTS quantity NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS unit TEXT DEFAULT 'kg',
ADD COLUMN IF NOT EXISTS unit_price NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_amount NUMERIC DEFAULT 0;

-- 2. Fix Orders table
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS delivery_status TEXT DEFAULT 'pending';

-- 3. Fix Orders Details table
ALTER TABLE public.orders_details
ADD COLUMN IF NOT EXISTS order_name TEXT;
