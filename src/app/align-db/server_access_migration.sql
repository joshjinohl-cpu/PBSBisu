-- Application tables are accessible only through verified server routes.
-- Apply only with the compatible app gateway; rollback is generated from the prior metadata.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ DECLARE item record; BEGIN
  FOR item IN SELECT c.relname,c.relkind FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','v') LOOP
    IF item.relkind='r' THEN EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',item.relname); END IF;
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',item.relname);
    EXECUTE format('GRANT ALL ON public.%I TO service_role',item.relname);
  END LOOP;
END $$;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC,anon,authenticated;
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
