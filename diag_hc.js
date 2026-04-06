const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function check() {
  const { data: types, error: e1 } = await supabase.from('user_types').select('*');
  console.log('--- USER TYPES ---');
  console.log(JSON.stringify(types || e1, null, 2));

  const { data: user, error: e2 } = await supabase.from('users').select('*').limit(1);
  console.log('--- USER COLUMNS ---');
  if (user && user.length > 0) {
    console.log(Object.keys(user[0]));
  } else {
    console.log('No users or error:', e2);
  }
}
check();
