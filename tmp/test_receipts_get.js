const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data, error } = await supabase
    .from("receipts")
    .select(`
      id, receipt_number, amount, notes, issued_date, order_id,
      orders (
        payment_method_id,
        users!fk_orders_customer (fname, lname)
      )
    `)
    .limit(1)
    .order("issued_date", { ascending: false });

  if (error) {
    console.error("GET Receipts error:", error);
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

run();
