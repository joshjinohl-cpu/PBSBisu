-- Read-only aggregate proof of data preservation; emits no individual records.
SELECT jsonb_object_agg(table_name, summary ORDER BY table_name) AS fingerprints
FROM (
  SELECT c.relname AS table_name,
    (xpath('//summary/text()', query_to_xml(format(
      'SELECT jsonb_build_object(''rows'',count(*),''digest'',md5(coalesce(string_agg(md5(to_jsonb(t)::text),'''' ORDER BY md5(to_jsonb(t)::text)),'''')))::text AS summary FROM public.%I t',
      c.relname),false,true,'')))[1]::text::jsonb AS summary
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r'
) snapshots;
