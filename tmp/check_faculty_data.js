const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkFacultyData() {
  console.log('Checking faculty_profiles data...');
  const { data, error } = await supabase
    .from('faculty_profiles')
    .select('*')
    .limit(5);

  if (error) {
    console.error('Error:', error);
  } else {
    console.log('Faculty Profiles:', data);
    
    // Try to insert a duplicate employee_id for a DIFFERENT user_id to see if it conflicts
    if (data.length > 0) {
      const existingEmployeeId = data[0].employee_id;
      console.log('Testing employee_id conflict with:', existingEmployeeId);
      
      // Find another user_id
      const { data: otherUser } = await supabase.from('users').select('user_id').neq('user_id', data[0].user_id).limit(1).single();
      if (otherUser) {
        console.log('Attempting insert with other user_id:', otherUser.user_id);
        const { error: conflictError } = await supabase
          .from('faculty_profiles')
          .insert([{ user_id: otherUser.user_id, employee_id: existingEmployeeId }]);
        
        if (conflictError) {
          console.log('Conflict found (maybe expected):', conflictError.code, conflictError.message);
        } else {
          console.log('No conflict! employee_id is not unique or other issues.');
        }
      }
    }
  }
}

checkFacultyData();
