const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function getSchema() {
  try {
    // Try to query the information_schema
    // Since anon key might not have access to information_schema, we might have to use service_role key if available.
    // Let's check what's in the env file first.
    console.log("Checking credentials...");
  } catch (error) {
    console.error("Error:", error.message);
  }
}

getSchema();
