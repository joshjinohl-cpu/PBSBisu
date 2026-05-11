-- Run this in your Supabase SQL Editor
-- We use "issued_by_id" to avoid breaking the "receipts_full" view dependency
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS issued_by_id INTEGER;

-- Ensure other columns are present
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS order_id INTEGER;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS receipt_number TEXT;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS amount NUMERIC(12,2);
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS customer_name TEXT;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS items_summary TEXT;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS issued_date TIMESTAMPTZ DEFAULT now();

-- Refresh PostgREST cache
NOTIFY pgrst, 'reload schema';
