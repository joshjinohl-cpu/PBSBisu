import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function checkUserTypes() {
  const { data, error } = await supabase.from('user_types').select('*');
  if (error) {
    console.error('Error fetching user_types:', error);
    return;
  }
  console.log('User Types Mapping:');
  console.table(data);
  
  const { data: usersCols, error: usersError } = await supabase.rpc('get_column_names', { table_name: 'users' });
  if (usersError) {
    // If RPC doesn't exist, try a simple select 1
    const { data: userSample } = await supabase.from('users').select('*').limit(1);
    console.log('User Table Sample (to see columns):', userSample ? Object.keys(userSample[0] || {}) : 'No data');
  } else {
    console.log('Users Table Columns:', usersCols);
  }
}

checkUserTypes();
