const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function go() {
  const { data: prod } = await sb.from('products').select('*').eq('product_id', 19).single();
  if(!prod) {
    console.log('Product 19 not found!');
  } else {
    console.log('Original Product 19:', prod);
  }

  // simulate update
  const payload = {
      product_name: "Test Name",
      stock_quantity: 10,
      price: 10.5,
      category_id: prod ? prod.category_id : null,
      unit: "pcs",
      description: "Test Desc",
      harvest_date: null,
      image_url: null,
  };
  console.log('Sending Payload:', payload);

  const { error } = await sb.from('products').update(payload).eq('product_id', 19);
  if (error) {
     console.log('Exact Update Error:', JSON.stringify(error, null, 2));
  } else {
     console.log('Success! No error.');
  }

  process.exit(0);
}
go();
