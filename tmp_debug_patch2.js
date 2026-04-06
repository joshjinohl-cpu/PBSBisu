const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function go() {
  const resId = "2cbaccdb-e48d-46b7-912b-805567323199";
  const body = { payment_status_type_id: 15 };

  const { data, error } = await sb
    .from("reservations")
    .update(body)
    .eq("reservation_id", resId)
    .select(`*, products(product_name)`)
    .single();

  if (error) {
     console.log('PATCH update error:', JSON.stringify(error, null, 2));
  } else {
     console.log('PATCH success:', data);
  }
  process.exit(0);
}
go();
