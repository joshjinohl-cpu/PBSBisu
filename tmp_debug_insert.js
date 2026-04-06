const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function ensureStatus(name) {
  let { data } = await sb.from('status_types').select('*').ilike('status_name', name).single();
  if (!data) {
     await sb.from('status_types').insert([{ status_name: name }]);
     let st = await sb.from('status_types').select('*').ilike('status_name', name).single();
     data = st.data;
  }
  return data;
}

async function go() {
  const s1 = await ensureStatus('confirmed');
  const s2 = await ensureStatus('delivered');
  const s3 = await ensureStatus('paid');
  console.log('Confirmed:', s1.status_type_id);
  console.log('Delivered:', s2.status_type_id);
  console.log('Paid:', s3.status_type_id);
  process.exit(0);
}
go();
