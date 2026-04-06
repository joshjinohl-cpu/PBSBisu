const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function go() {
  const { data, error } = await sb.from('reservations').select('*').limit(1);
  if (data && data.length > 0) {
      console.log('Reservations columns:', Object.keys(data[0]).join(', '));
  } else {
      console.log('Error/No data:', error ? error.message : 'no data');
      
      const { data: cols } = await sb.rpc('get_columns', { table_name: 'reservations' }).catch(()=>({}));
      console.log('Cols:', cols);
  }
  process.exit(0);
}
go();
