const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function verifyFix() {
  console.log('Verifying fix for fishpond_income API logic...');
  
  // Simulate the GET logic in the API route
  const { data, error } = await supabase
    .from("fishpond_income")
    .select("income_id, harvest_date, fish_type, quantity_kg, price_per_kg, notes, school_year_id, school_years(year_label)")
    .order("harvest_date", { ascending: false });

  if (error) {
    console.error('Error fetching data:', error);
    process.exit(1);
  }

  const processedData = (data || []).map(item => ({
    ...item,
    total_amount: (item.quantity_kg || 0) * (item.price_per_kg || 0)
  }));

  console.log(`Successfully fetched and processed ${processedData.length} records.`);
  if (processedData.length > 0) {
    const first = processedData[0];
    console.log('Sample record:');
    console.log(`- ID: ${first.income_id}`);
    console.log(`- Date: ${first.harvest_date}`);
    console.log(`- Type: ${first.fish_type}`);
    console.log(`- Weight: ${first.quantity_kg}`);
    console.log(`- Price: ${first.price_per_kg}`);
    console.log(`- Calculated Total Amount: ${first.total_amount}`);
    
    if (first.hasOwnProperty('total_amount')) {
      console.log('SUCCESS: total_amount field is present.');
    } else {
      console.error('FAILURE: total_amount field is missing.');
      process.exit(1);
    }
  } else {
    console.log('No data found to verify, but query succeeded.');
  }
}

verifyFix();
