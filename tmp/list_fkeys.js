const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, serviceKey;
lines.forEach(l => {
  if (l.trim().startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.trim().startsWith('SUPABASE_SERVICE_ROLE_KEY=')) serviceKey = l.split('=')[1].trim();
});

const supabase = createClient(url, serviceKey);

async function run() {
  console.log("Listing tables referencing school_years...");
  
  // We can run an RPC or raw SQL query if we have an RPC, or check which tables have school_year_id
  // Let's write a query to info schema, using RPC or management API if we can, or just inspect.
  // Wait, let's see if we can do an RPC call to query pg_constraint
  // We don't know if get_school_years_pk or another RPC exists.
  // Let's just try fetching from cutoffs, credits, fishpond_income, etc. to see if they exist and have rows with school_year_id
  const tables = ['cutoffs', 'credits', 'fishpond_income', 'funds_savings', 'savings', 'orders', 'sales'];
  for (const t of tables) {
    try {
      const { data, error } = await supabase.from(t).select('school_year_id').limit(1);
      if (error) {
        console.log(`Table ${t}: Error/Not exist: ${error.message}`);
      } else {
        console.log(`Table ${t}: Exists!`);
        // Let's see if there are any rows referencing ID 3 or 6
        const { count, error: countErr } = await supabase.from(t).select('*', { count: 'exact', head: true }).eq('school_year_id', 6);
        const { count: count3, error: countErr3 } = await supabase.from(t).select('*', { count: 'exact', head: true }).eq('school_year_id', 3);
        console.log(`  Rows referencing ID 6: ${countErr ? countErr.message : count}`);
        console.log(`  Rows referencing ID 3: ${countErr3 ? countErr3.message : count3}`);
      }
    } catch (e) {
      console.log(`Table ${t}: Exception: ${e.message}`);
    }
  }
}

run();
