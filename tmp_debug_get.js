const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function go() {
  const { data, error } = await sb
      .from("service_inquiries")
      .select(`
        *,
        users:user_id (fullname, email),
        auxiliary_services:service_id (name, category, price)
      `)
      .order("created_at", { ascending: false });
  if (error) {
     console.log('GET Error:', JSON.stringify(error, null, 2));
  } else {
     console.log('GET Success!', data.length);
  }
  process.exit(0);
}
go();
