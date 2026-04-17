const fs = require('fs');
const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, key;
lines.forEach(l => {
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY=')) key = l.split('=')[1].trim();
});

async function run() {
  // Check school_years columns
  const res1 = await fetch(`${url}/rest/v1/school_years?select=*&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  console.log("school_years cols:", res1.status, await res1.text());
  
  // Check orders columns (first record)
  const res2 = await fetch(`${url}/rest/v1/orders?select=*&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  console.log("orders cols:", res2.status, await res2.text());
}
run();
