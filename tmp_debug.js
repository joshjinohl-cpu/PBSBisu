const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});

async function go() {
  const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`, {
    headers: {
       'apikey': env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
       'Accept': 'application/openapi+json'
    }
  });
  const data = await res.json();
  const keys = Object.keys(data.definitions.orders.properties).filter(k => k.includes('status') || k.includes('method'));
  console.log('Props:', keys);
  console.log('Definition orders:', JSON.stringify(data.definitions.orders, null, 2));
  process.exit(0);
}
go();
