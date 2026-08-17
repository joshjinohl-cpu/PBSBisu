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
  console.log("Checking credits columns and nullability...");
  
  // We can check if we can update one of the credits referencing school_year_id to null
  // Let's get a credit that has school_year_id
  const { data, error } = await supabase.from('credits').select('id, school_year_id').not('school_year_id', 'is', null).limit(1);
  if (error) {
    console.error("Error fetching credit:", error);
    return;
  }
  if (data.length === 0) {
    console.log("No credits found with non-null school_year_id");
    return;
  }
  const credit = data[0];
  console.log("Found credit:", credit);

  console.log("Attempting to set school_year_id list to null for credit ID:", credit.id);
  const { data: updated, error: updateErr } = await supabase
    .from('credits')
    .update({ school_year_id: null })
    .eq('id', credit.id)
    .select();
    
  if (updateErr) {
    console.log("Could NOT set school_year_id to null in credits:", updateErr.message);
  } else {
    console.log("SUCCESS! school_year_id in credits is nullable. Restoring original value...");
    await supabase.from('credits').update({ school_year_id: credit.school_year_id }).eq('id', credit.id);
  }
}

run();
