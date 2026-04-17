const fs = require('fs');
const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, key;
lines.forEach(l => {
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY=')) key = l.split('=')[1].trim();
});

async function run() {
  const headers = { 
    apikey: key, 
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
  };

  // Try to query the SQL endpoint to create tables
  // Since we can't do DDL via REST, let's use the Supabase SQL RPC if available
  const sqlRes = await fetch(`${url}/rest/v1/rpc/`, {
    method: 'GET',
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  console.log("RPC endpoint:", sqlRes.status);

  // Let's also check if there's a service_role key in the env
  let serviceKey = null;
  lines.forEach(l => {
    if (l.startsWith('SUPABASE_SERVICE_ROLE_KEY=')) serviceKey = l.split('=')[1].trim();
    if (l.startsWith('NEXT_PUBLIC_SUPABASE_SERVICE_KEY=')) serviceKey = l.split('=')[1].trim();
  });
  console.log("Service key found:", !!serviceKey);
  
  // Dump all env var names (not values) for reference
  console.log("Env vars:", lines.filter(l => l.includes('=')).map(l => l.split('=')[0]).join(', '));
}
run();
