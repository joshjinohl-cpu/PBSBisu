-- Normalize service inquiry statuses without changing statuses used by orders or reservations.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- The current highest status ID is 20. Sync the serial sequence before adding ID 21.
SELECT setval(
  pg_get_serial_sequence('public.status_types', 'status_type_id'),
  greatest((SELECT coalesce(max(status_type_id), 1) FROM public.status_types), 1),
  true
);

INSERT INTO public.status_types(status_type_id, status_name, category)
VALUES (21, 'accepted', 'service')
ON CONFLICT (status_name) DO NOTHING;

-- Use one canonical Pending row for service inquiries and a service-specific Accepted row.
UPDATE public.service_inquiries SET status_type_id = 1 WHERE status_type_id = 4;
UPDATE public.service_inquiries SET status_type_id = 21 WHERE status_type_id = 6;
UPDATE public.service_inquiries
SET status_type_id = 1
WHERE status_type_id IS NULL OR status_type_id NOT IN (1, 3, 20, 21);

-- Keep future generated status IDs above the new row.
SELECT setval(
  pg_get_serial_sequence('public.status_types', 'status_type_id'),
  greatest((SELECT coalesce(max(status_type_id), 1) FROM public.status_types), 1),
  true
);

COMMIT;
