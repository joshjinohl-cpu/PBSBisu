const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, serviceKey;
lines.forEach(l => {
  if (l.trim().startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.trim().startsWith('SUPABASE_SERVICE_ROLE_KEY=')) serviceKey = l.split('=')[1].trim();
});

const supabase = createClient(url, serviceKey);

async function run() {
  console.log("Attempting to delete school year ID 6...");
  try {
    const { data: firstTry, error: firstErr } = await supabase
      .from('school_years')
      .delete()
      .eq('school_year_id', 6);
    if (firstErr) {
      console.error("Error deleting ID 6:", firstErr);
    } else {
      console.log("Deleted ID 6 successfully (or not found):", firstTry);
    }
  } catch (err) {
    console.error("Caught error ID 6:", err);
  }

  console.log("\nAttempting to delete school year ID 3...");
  try {
    const { data: secondTry, error: secondErr } = await supabase
      .from('school_years')
      .delete()
      .eq('school_year_id', 3);
    if (secondErr) {
      console.error("Error deleting ID 3:", secondErr);
    } else {
      console.log("Deleted ID 3 successfully (or not found):", secondTry);
    }
  } catch (err) {
    console.error("Caught error ID 3:", err);
  }
}

run();
