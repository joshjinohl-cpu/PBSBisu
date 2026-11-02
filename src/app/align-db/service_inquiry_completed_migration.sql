-- Add the completed status used by service inquiries.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Synchronize the serial sequence, then let it choose the next free ID.
SELECT setval(
  pg_get_serial_sequence('public.status_types', 'status_type_id'),
  greatest((SELECT coalesce(max(status_type_id), 1) FROM public.status_types), 1),
  true
);

INSERT INTO public.status_types(status_name)
VALUES ('completed')
ON CONFLICT (status_name) DO NOTHING;

-- Keep the serial sequence aligned if the status already existed.
SELECT setval(
  pg_get_serial_sequence('public.status_types', 'status_type_id'),
  greatest((SELECT coalesce(max(status_type_id), 1) FROM public.status_types), 1),
  true
);

COMMIT;
