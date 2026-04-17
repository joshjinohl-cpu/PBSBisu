const fs = require('fs');
const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, key;
lines.forEach(l => {
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY=')) key = l.split('=')[1].trim();
});

async function run() {
    const res = await fetch(`${url}/rest/v1/fishpond_income`, {
      method: 'POST',
      headers: { 
        apikey: key, 
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify({})
    });
    const text = await res.text();
    console.log("fishpond_income POST empty:", res.status, text);
}
run();
