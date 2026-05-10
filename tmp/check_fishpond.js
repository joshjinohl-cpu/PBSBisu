const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkFishpondIncome() {
  console.log('Checking fishpond_income table...');
  const { data, error } = await supabase
    .from('fishpond_income')
    .select('income_id, harvest_date, fish_type, quantity_kg, price_per_kg, total_amount, notes, school_year_id, school_years(year_label)')
    .limit(1);

  if (error) {
    console.error('Error fetching fishpond_income (with relations):', error);
    // Let's try to fetch just one row to see all columns
    const { data: allData, error: allError } = await supabase
      .from('fishpond_income')
      .select('*')
      .limit(1);
    
    if (allError) {
      console.error('Error fetching all columns:', allError);
    } else {
      console.log('Available columns in fishpond_income:', allData.length > 0 ? Object.keys(allData[0]) : 'No data found');
    }
  } else {
    console.log('Successfully fetched fishpond_income data:', data);
  }
}

checkFishpondIncome();
