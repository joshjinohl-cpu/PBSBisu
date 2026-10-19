-- Preserve all receipts even after a related customer/product has been removed.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE VIEW public.receipts_full WITH (security_invoker=true) AS
SELECT r.id,r.order_id,r.receipt_number,r.issued_date,r.amount,r.issued_by,r.notes,r.created_at,
  coalesce(nullif(r.customer_name,''),nullif(concat_ws(' ',u.fname,u.lname),''),'Deleted customer')::text AS customer_name,
  pm.method_name AS payment_method,
  coalesce(nullif(r.items_summary,''),string_agg(p.product_name || ' x' || od.quantity,'; ' ORDER BY od.order_details_id)) AS items_summary
FROM public.receipts r
LEFT JOIN public.orders o ON o.order_id=r.order_id
LEFT JOIN public.users u ON u.user_id=o.user_id
LEFT JOIN public.payment_methods pm ON pm.payment_method_id=o.payment_method_id
LEFT JOIN public.orders_details od ON od.order_id=o.order_id
LEFT JOIN public.products p ON p.product_id=od.product_id
GROUP BY r.id,u.fname,u.lname,pm.method_name;
COMMIT;
