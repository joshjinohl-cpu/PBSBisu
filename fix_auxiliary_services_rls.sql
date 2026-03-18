-- Auxiliary Services RLS Fix
-- Run this in your Supabase SQL Editor to allow managing services

-- 1. Enable RLS
ALTER TABLE auxiliary_services ENABLE ROW LEVEL SECURITY;

-- 2. Allow everyone to view services
CREATE POLICY "Allow public select" 
ON auxiliary_services FOR SELECT 
TO public 
USING (true);

-- 3. Allow authenticated users (Admins/Staff) to manage services
CREATE POLICY "Allow authenticated manage" 
ON auxiliary_services FOR ALL 
TO authenticated 
USING (true) 
WITH CHECK (true);
