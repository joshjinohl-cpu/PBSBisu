const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function go() {
  const test1 = await sb.from('services').select('*').limit(1);
  console.log('services exists?', test1.error ? test1.error.message : 'YES');
  
  const test2 = await sb.from('auxiliary_services').select('*').limit(1);
  console.log('auxiliary_services exists?', test2.error ? test2.error.message : 'YES');

  process.exit(0);
}
go();
