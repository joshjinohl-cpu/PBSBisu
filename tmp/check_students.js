const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkStudentProfiles() {
  console.log('Checking student_profiles table...');
  const { data, error } = await supabase
    .from('student_profiles')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error fetching student_profiles:', error);
  } else {
    console.log('Available columns in student_profiles:', data.length > 0 ? Object.keys(data[0]) : 'Table is empty');
  }
}

checkStudentProfiles();
