const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkFacultyProfiles() {
  console.log('Checking faculty_profiles table...');
  const { data, error } = await supabase
    .from('faculty_profiles')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error fetching faculty_profiles:', error);
  } else {
    console.log('Available columns in faculty_profiles:', data.length > 0 ? Object.keys(data[0]) : 'Table is empty');
    
    // Try a dummy upsert to see what happens
    // We need a test user_id, let's try to find one or use a likely one
    console.log('Attempting to find an existing user_id...');
    const { data: userData } = await supabase.from('users').select('user_id').limit(1).single();
    if (userData) {
      console.log('Attempting upsert with user_id:', userData.user_id);
      const { error: upsertError } = await supabase
        .from('faculty_profiles')
        .upsert({ user_id: userData.user_id, employee_id: 'TEST_CONFLICT_CHECK' });
      
      if (upsertError) {
        console.error('Upsert failed:', upsertError);
      } else {
        console.log('Upsert succeeded!');
      }
    }
  }
}

checkFacultyProfiles();
