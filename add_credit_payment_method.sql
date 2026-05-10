-- Add "Credit" payment method (ID 5) to the payment_methods table
-- Run this in the Supabase SQL Editor if it doesn't already exist

INSERT INTO payment_methods (payment_method_id, method_name)
VALUES (5, 'Credit')
ON CONFLICT (payment_method_id) DO NOTHING;
