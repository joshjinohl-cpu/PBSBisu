const fs = require('fs');
const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, key;
lines.forEach(l => {
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY=')) key = l.split('=')[1].trim();
});

async function run() {
  // Insert a test record and see which PK column comes back
  const res = await fetch(`${url}/rest/v1/school_years`, {
    method: 'POST',
    headers: { 
      apikey: key, 
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    },
    body: JSON.stringify({ year_label: "TEST_DELETE_ME" })
  });
  const data = await res.text();
  console.log("school_years insert:", res.status, data);
}
run();
