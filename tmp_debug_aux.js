const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function go() {
  const test2 = await sb.from('auxiliary_services').select('*').limit(1);
  if (test2.data && test2.data.length > 0) {
      console.log('auxiliary_services columns:', Object.keys(test2.data[0]).join(', '));
  } else if (test2.error) {
      console.log('Error:', test2.error.message);
  } else {
      console.log('No data but successful');
  }

  // Also describe the columns from pg_attribute just to be sure if empty
  const { data: cols } = await sb.rpc('get_columns', { table_name: 'auxiliary_services' }).catch(() => ({}));
  if (cols) console.log('RPC cols:', cols);

  process.exit(0);
}
go();
