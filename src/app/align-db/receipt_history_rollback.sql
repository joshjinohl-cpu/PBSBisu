BEGIN;
CREATE OR REPLACE VIEW public.receipts_full WITH (security_invoker=true) AS
 SELECT r.id,
    r.order_id,
    r.receipt_number,
    r.issued_date,
    r.amount,
    r.issued_by,
    r.notes,
    r.created_at,
    (((u.fname)::text || ' '::text) || (u.lname)::text) AS customer_name,
    pm.method_name AS payment_method,
    string_agg(((p.product_name || ' x'::text) || (od.quantity)::text), '; '::text ORDER BY od.order_details_id) AS items_summary
   FROM (((((receipts r
     JOIN orders o ON ((o.order_id = r.order_id)))
     JOIN users u ON ((u.user_id = o.user_id)))
     JOIN payment_methods pm ON ((pm.payment_method_id = o.payment_method_id)))
     JOIN orders_details od ON ((od.order_id = o.order_id)))
     JOIN products p ON ((p.product_id = od.product_id)))
  GROUP BY r.id, r.order_id, r.receipt_number, r.issued_date, r.amount, r.issued_by, r.notes, r.created_at, u.fname, u.lname, pm.method_name;
COMMIT;
