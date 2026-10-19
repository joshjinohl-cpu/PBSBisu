const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkCreditsTable() {
  console.log('Checking credits table schema...');
  const { data, error } = await supabase
    .from('credits')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error fetching credits:', error);
  } else {
    console.log('Available columns in credits:', data.length > 0 ? Object.keys(data[0]) : 'Table is empty, checking structure via metadata... (Not easily possible via anon client, trying to insert dummy)');
    
    // Try a dummy insert with minimal fields to see if it works
    const { error: insertError } = await supabase
      .from('credits')
      .insert([{
        total_amount: 0,
        credit_date: new Date().toISOString().split('T')[0]
      }]);
    
    if (insertError) {
      console.error('Dummy insert failed:', insertError);
    } else {
      console.log('Dummy insert succeeded!');
    }
  }
}

checkCreditsTable();
