const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkOrdersDetails() {
  console.log('Checking orders_details table schema...');
  const { data, error } = await supabase
    .from('orders_details')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error fetching orders_details:', error);
  } else {
    console.log('Available columns in orders_details:', data.length > 0 ? Object.keys(data[0]) : 'Table is empty');
    
    // Try a dummy insert with all columns mentioned in the error
    console.log('Testing insert with columns from error...');
    const { error: insertError } = await supabase
      .from('orders_details')
      .insert([{
        order_id: 1,
        product_id: 1,
        sub_total: 0,
        order_name: 'test',
        quantity: 1,
        unit_price: 0
      }]);
    
    if (insertError) {
      console.error('Insert failed:', insertError.code, insertError.message);
    } else {
      console.log('Insert successfully verified columns!');
    }
  }
}

checkOrdersDetails();
