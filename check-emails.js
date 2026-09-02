require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
  const { data, error } = await supabase.from('users').select('user_id, fname, lname, email').limit(10);
  console.log("DB Error:", error);
  console.log("Users Table Emails:", data);

  const { data: authData, error: authError } = await supabase.auth.admin.listUsers();
  console.log("Auth Error:", authError);
  console.log("Auth Users:", authData?.users.map(u => ({ id: u.id, email: u.email })));
}
check();
