-- Private application backup. Redirect output to .private-backups/, never the terminal.
-- Uses one consistent read-only statement snapshot; includes all public base-table rows.
SELECT jsonb_build_object(
  'captured_at',now(),
  'tables',(SELECT jsonb_object_agg(c.relname,x.data::jsonb)
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    CROSS JOIN LATERAL XMLTABLE('/table/row' PASSING query_to_xml(format(
      'SELECT coalesce(jsonb_agg(to_jsonb(t)),''[]''::jsonb)::text AS data FROM public.%I t',c.relname),false,false,'')
      COLUMNS data text PATH 'data') x
    WHERE n.nspname='public' AND c.relkind='r'),
  'views',(SELECT jsonb_agg(jsonb_build_object('name',viewname,'definition',definition)) FROM pg_views WHERE schemaname='public'),
  'functions',(SELECT jsonb_agg(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON p.pronamespace=n.oid WHERE n.nspname='public' AND p.prokind='f'),
  'sequences',(SELECT jsonb_agg(to_jsonb(s)) FROM pg_sequences s WHERE schemaname='public')
) AS application_backup;
