
const { createClient } = require('@supabase/supabase-js');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(url, key);

async function inspect() {
  console.log('Testing insert without date column...');
  const { data, error } = await supabase.from('funds').insert([{
    fund_name: 'Test Schema',
    amount: 100,
    transaction_date: new Date().toISOString().split('T')[0]
  }]).select();

  if (error) {
    console.error('Insert Error:', error.message);
  } else {
    console.log('Insert Success! Columns:', Object.keys(data[0]));
    // Clean up
    await supabase.from('funds').delete().eq('id', data[0].id);
  }
}
inspect();
