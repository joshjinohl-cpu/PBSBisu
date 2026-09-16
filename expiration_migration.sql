-- Add expiration_date to products table for tracking near-expiry items
ALTER TABLE products ADD COLUMN expiration_date DATE DEFAULT NULL;

-- Reload Supabase Schema Cache
NOTIFY pgrst, reload_schema;
