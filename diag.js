const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function check() {
  const { data: types, error: e1 } = await supabase.from('user_types').select('*');
  console.log('Types:', types || e1);

  const { data: user, error: e2 } = await supabase.from('users').select('*').limit(1);
  if (user && user.length > 0) {
    console.log('User columns:', Object.keys(user[0]));
  } else {
    console.log('No users or error:', e2);
  }
}
check();
