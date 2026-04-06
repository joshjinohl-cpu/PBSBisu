const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function go() {
  const { data, error } = await sb.from('service_inquiries').select('*').limit(1);
  if (error) {
     console.log('Error querying service_inquiries:', error.message);
  } else {
     console.log('service_inquiries is alive:', JSON.stringify(data));
  }
  process.exit(0);
}
go();
