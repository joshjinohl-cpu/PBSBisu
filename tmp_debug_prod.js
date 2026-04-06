const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function go() {
  const test1 = await sb.from('products').select('*').limit(1);
  if (test1.data && test1.data.length > 0) {
      console.log('Product columns:', Object.keys(test1.data[0]).join(', '));
  } else if (test1.error) {
      console.log('Test Prod error:', test1.error.message);
  } else {
      console.log('No data but successful');
  }
  process.exit(0);
}
go();
