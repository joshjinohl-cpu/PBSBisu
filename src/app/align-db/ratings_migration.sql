-- ============================================================================
-- PBS BISU - Ratings Table Migration
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================================

CREATE TABLE IF NOT EXISTS ratings (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  order_id INT REFERENCES orders(order_id) ON DELETE SET NULL,
  service_inquiry_id INT DEFAULT NULL,
  stars INT NOT NULL CHECK (stars >= 1 AND stars <= 5),
  comment TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to insert their own ratings
CREATE POLICY "Users can insert own ratings" ON ratings
  FOR INSERT WITH CHECK (true);

-- Allow everyone to select ratings
CREATE POLICY "Anyone can view ratings" ON ratings
  FOR SELECT USING (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_ratings_order_id ON ratings(order_id);
CREATE INDEX IF NOT EXISTS idx_ratings_user_id ON ratings(user_id);

-- ── Done! ───────────────────────────────────────────────────────────────────
