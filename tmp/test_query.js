const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testCredits() {
  console.log("Testing credits query...");
  const { data, error } = await supabase
    .from("credits")
    .select("*, users(fname, mname, lname, ext), school_years(year_label), products(product_name)")
    .order("credit_date", { ascending: false });
  
  if (error) {
    console.error("Credits query error:", error);
  } else {
    console.log("Credits query success! Data count:", data.length);
    if (data.length > 0) {
      console.log("First item:", data[0]);
    }
  }
}

async function testFishpond() {
  console.log("Testing fishpond_income query...");
  const { data, error } = await supabase
    .from("fishpond_income")
    .select("income_id, harvest_date, fish_type, quantity_kg, price_per_kg, notes, school_year_id, school_years(year_label)")
    .order("harvest_date", { ascending: false });

  if (error) {
    console.error("Fishpond query error:", error);
  } else {
    console.log("Fishpond query success! Data count:", data.length);
    if (data.length > 0) {
      console.log("First item:", data[0]);
    }
  }
}

async function run() {
  await testCredits();
  await testFishpond();
}

run();
