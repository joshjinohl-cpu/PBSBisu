const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const env = fs.readFileSync('.env.local', 'utf8');
const url = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.+)/)[1].trim();
const serviceKey = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.+)/)[1].trim();
const db = createClient(url, serviceKey);

async function run() {
  // Use rpc to run raw SQL via Supabase
  const { data, error } = await db.rpc('exec_sql', {
    query: "ALTER TABLE products ADD COLUMN IF NOT EXISTS last_year_price NUMERIC DEFAULT 0;"
  });

  if (error) {
    // If rpc doesn't exist, try direct REST
    fs.writeFileSync('migration-out.txt', 'RPC failed: ' + error.message + '. Please add column manually in Supabase dashboard.');
  } else {
    fs.writeFileSync('migration-out.txt', 'SUCCESS: last_year_price column added');
  }
}
run();
