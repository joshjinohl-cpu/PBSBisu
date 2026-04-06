const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function test() {
  const { data, error } = await supabase
    .from("orders")
    .select(`*, users!fk_orders_user(fullname)`)
    .eq("is_deleted", true)
    .order("deleted_at", { ascending: false });

  console.log("Error:", error);
  console.log("Data count:", data ? data.length : 0);
}
test();
