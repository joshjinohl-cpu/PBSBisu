-- Metadata only: no customer records, password hashes, or application secrets.
SELECT json_build_object(
 'tables',(SELECT json_agg(row_to_json(t)) FROM (SELECT c.relname AS name,c.relkind,c.relrowsecurity AS rls,c.reloptions FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','v') ORDER BY c.relname)t),
 'columns',(SELECT json_agg(row_to_json(t)) FROM (SELECT table_name,column_name,data_type,udt_name,character_maximum_length,numeric_precision,numeric_scale,is_nullable,column_default,is_identity FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position)t),
 'constraints',(SELECT json_agg(row_to_json(t)) FROM (SELECT c.conrelid::regclass::text AS table_name,c.conname,c.convalidated,pg_get_constraintdef(c.oid) AS definition FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public' ORDER BY 1,2)t),
 'indexes',(SELECT json_agg(row_to_json(t)) FROM (SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY 1,2)t),
 'policies',(SELECT json_agg(row_to_json(t)) FROM (SELECT tablename,policyname,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' ORDER BY 1,2)t),
 'grants',(SELECT json_agg(row_to_json(t)) FROM (SELECT table_name,grantee,privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND grantee IN ('anon','authenticated') ORDER BY 1,2,3)t),
 'triggers',(SELECT json_agg(row_to_json(t)) FROM (SELECT event_object_table,trigger_name,action_statement FROM information_schema.triggers WHERE trigger_schema='public')t)
) AS schema_metadata;
