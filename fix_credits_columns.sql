-- SQL to fix missing columns in the credits table
-- Run this in your Supabase SQL Editor

ALTER TABLE public.credits 
ADD COLUMN IF NOT EXISTS product_name TEXT,
ADD COLUMN IF NOT EXISTS quantity NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS unit TEXT DEFAULT 'kg',
ADD COLUMN IF NOT EXISTS unit_price NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_amount NUMERIC DEFAULT 0;

-- Optional: Update existing records if necessary (though they might be empty)
-- UPDATE public.credits SET total_amount = 0 WHERE total_amount IS NULL;
