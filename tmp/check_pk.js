const fs = require('fs');
const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, serviceKey;
lines.forEach(l => {
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.startsWith('SUPABASE_SERVICE_ROLE_KEY=')) serviceKey = l.split('=')[1].trim();
});

async function run() {
  // Use the information_schema to find the school_years PK column
  const res = await fetch(`${url}/rest/v1/rpc/get_school_years_pk`, {
    method: 'POST',
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  console.log("RPC:", res.status);

  // Alternative: just try to select with specific column names
  const res2 = await fetch(`${url}/rest/v1/school_years?select=id,school_year_id,year_label&limit=1`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
  });
  const text2 = await res2.text();
  console.log("school_years select id,school_year_id:", res2.status, text2);
}
run();
