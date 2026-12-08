-- Link legacy guest orders only when their normalized phone number matches
-- exactly one non-admin, non-staff account. Ambiguous/unmatched rows are untouched.
BEGIN;
SET LOCAL lock_timeout = '5s';

WITH user_digits AS (
  SELECT u.user_id,
    regexp_replace(coalesce(u.contact_number, ''), '[^0-9]', '', 'g') AS digits
  FROM public.users u
  JOIN public.user_roles ur ON ur.user_role_id=u.user_role_id
  WHERE u.deleted_at IS NULL
    AND lower(ur.role_name) NOT IN ('admin', 'staff')
), normalized_users AS (
  SELECT user_id,
    CASE WHEN digits LIKE '63%' AND length(digits)=12
      THEN '0' || substr(digits, 3)
      ELSE digits
    END AS phone_key
  FROM user_digits
  WHERE digits <> ''
), unique_customer_phones AS (
  SELECT phone_key, min(user_id) AS user_id
  FROM normalized_users
  GROUP BY phone_key
  HAVING count(DISTINCT user_id)=1
), guest_order_digits AS (
  SELECT o.order_id, o.user_id,
    regexp_replace(coalesce(o.contact_number, ''), '[^0-9]', '', 'g') AS digits
  FROM public.orders o
  WHERE o.user_id IS NULL
), normalized_guest_orders AS (
  SELECT order_id,
    CASE WHEN digits LIKE '63%' AND length(digits)=12
      THEN '0' || substr(digits, 3)
      ELSE digits
    END AS phone_key
  FROM guest_order_digits
  WHERE digits <> ''
), linked_orders AS (
  UPDATE public.orders o
  SET user_id=matches.user_id
  FROM normalized_guest_orders guests
  JOIN unique_customer_phones matches USING (phone_key)
  WHERE o.order_id=guests.order_id AND o.user_id IS NULL
  RETURNING o.order_id, o.user_id
)
SELECT count(*) AS linked_orders FROM linked_orders;

COMMIT;
