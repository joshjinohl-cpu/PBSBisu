// Restores only into a fresh in-memory PostgreSQL database. No network or credentials.
import { readFileSync, writeFileSync } from 'node:fs';
import { setup } from '../tests/helpers/database.mjs';
const file=process.argv[2]||'.private-backups/application-before-c.json';
const backup=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/, '')).rows[0].application_backup;
const db=await setup({fixtures:false});
const quote=s=>'"'+s.replaceAll('"','""')+'"';
try {
  await db.exec("SET TIME ZONE 'UTC'");
  if (backup.tables.checkout_requests) {
    for (const migration of ['checkout_ratings_migration.sql','checkout_retention_migration.sql','rating_inquiry_compatibility_migration.sql','harvest_initialization_migration.sql','server_access_migration.sql']) {
      await db.exec(readFileSync('src/app/align-db/'+migration,'utf8'));
    }
  }
  // Constraints are deferred only inside the disposable restore target, not on Supabase.
  const {rows:fks}=await db.query("SELECT conrelid::regclass::text AS tab, conname FROM pg_constraint WHERE contype='f'");
  for(const fk of fks) await db.exec(`ALTER TABLE ${quote(fk.tab)} ALTER CONSTRAINT ${quote(fk.conname)} DEFERRABLE INITIALLY DEFERRED`);
  await db.exec('BEGIN; SET CONSTRAINTS ALL DEFERRED;');
  for(const [table,rows] of Object.entries(backup.tables)) {
    await db.query(`INSERT INTO public.${quote(table)} SELECT * FROM jsonb_populate_recordset(NULL::public.${quote(table)}, $1::jsonb)`,[JSON.stringify(rows)]);
  }
  await db.exec('COMMIT');
  // Preserve sequence progress as well as avoiding collisions with restored IDs.
  const {rows:generated}=await db.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND (is_identity='YES' OR column_default LIKE 'nextval(%')");
  for(const col of generated) {
    const sequence=(await db.query('SELECT pg_get_serial_sequence($1,$2) AS seq',['public.'+col.table_name,col.column_name])).rows[0].seq;
    const old=backup.sequences?.find(s=>sequence.endsWith('.'+s.sequencename));
    const next=old?.last_value===null||old?.last_value===undefined?1:Number(old.last_value)+Number(old.increment_by||1);
    await db.query(`SELECT setval($1,greatest($2,(SELECT coalesce(max(${quote(col.column_name)}),0)+1 FROM public.${quote(col.table_name)})),false)`,[sequence,next]);
  }
  let count=0;
  for(const [table,rows] of Object.entries(backup.tables)) {
    const actual=(await db.query(`SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') AS data FROM public.${quote(table)} t`)).rows[0].data;
    const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):value;
    const normalize=values=>values.map(row=>JSON.stringify(canonical(row))).sort();
    if(JSON.stringify(normalize(actual))!==JSON.stringify(normalize(rows))) throw Error(`Restored data mismatch: ${table}; record values suppressed`);
    count+=rows.length;
  }
  for(const view of backup.views||[]) await db.exec(`CREATE VIEW public.${quote(view.name)} AS ${view.definition}`);
  await db.exec(readFileSync('src/app/align-db/receipt_history_migration.sql','utf8'));
  const receiptCounts=(await db.query('SELECT (SELECT count(*) FROM receipts)::int AS base,(SELECT count(*) FROM receipts_full)::int AS view')).rows[0];
  if(receiptCounts.base!==receiptCounts.view) throw Error('Historical receipt projection lost records.');
  // All four previously applied routines are already reconstructed by setup.
  const report={tables:Object.keys(backup.tables).length,rows:count,views:backup.views.length,foreignKeysValidated:true,exactDataMatch:true,sequencesRestored:true,historicalReceiptsVisible:receiptCounts.view,target:'fresh in-memory PostgreSQL',scope:'public application data; excludes managed Auth, Storage files and provider configuration'};
  writeFileSync('docs/application-restore-result.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
} finally {await db.close();}
