const fs = require('fs');
const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, key;
lines.forEach(l => {
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY=')) key = l.split('=')[1].trim();
});

async function run() {
    // We can use a trick to list tables by trying to query a non-existent table and seeing the error, 
    // or use a more direct approach if we had a service key. 
    // With anon key, we can try to query common names or check if we can access postgrest structure.
    
    // Better way: query the announcements info since we know it exists, but what I really want is the full list.
    // I will try to fetch from 'cutoff' and 'receipts' directly to see if they 404.
    
    const tables = ['cutoff', 'cutoffs', 'receipt', 'receipts', 'school_years', 'school_year'];
    for (const t of tables) {
        const res = await fetch(`${url}/rest/v1/${t}?select=*&limit=1`, {
            headers: { apikey: key, Authorization: `Bearer ${key}` }
        });
        console.log(`${t}: ${res.status}`);
    }
}
run();
