-- ============================================================
-- Fix missing soft-delete columns for Trash & Archive feature
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

-- 1. Auxiliary Services — add soft-delete columns
ALTER TABLE auxiliary_services ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false;
ALTER TABLE auxiliary_services ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- 2. Announcements — add soft-delete columns
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false;
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- 3. Products — ensure soft-delete columns exist
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- 4. Announcements — add reservation/preorder columns if missing
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS max_reservation_limit INTEGER DEFAULT NULL;
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS preorder_deadline TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS is_reservation_enabled BOOLEAN DEFAULT false;
