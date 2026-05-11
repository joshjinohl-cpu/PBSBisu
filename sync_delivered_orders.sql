-- Update all orders that are 'delivered' to also be 'paid'
UPDATE public.orders 
SET payment_status_type_id = 15, delivery_status = 'delivered'
WHERE status_type_id = 14;

-- Also update service inquiries if needed
UPDATE public.service_inquiries
SET status_type_id = 14 -- Assuming they use the same status mapping
WHERE status_type_id = 14; 
