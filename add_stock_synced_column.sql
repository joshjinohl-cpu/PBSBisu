-- Add stock_synced column to announcements table
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS stock_synced BOOLEAN DEFAULT false;
