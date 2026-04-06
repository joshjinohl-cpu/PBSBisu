const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const m = l.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const CATEGORIES = ["Printing", "Binding", "School Supplies", "Others"];

async function go() {
  const { data: cats, error } = await sb.from('service_categories').select('*');
  if (error) {
     console.log('Error querying service_categories:', error.message);
  } else {
     console.log('service_categories:', JSON.stringify(cats));
     // Insert missing categories
     for (let c of CATEGORIES) {
        if (!cats.find(x => x.category_name === c)) {
           console.log(`Inserting ${c}`);
           await sb.from('service_categories').insert([{ category_name: c }]);
        }
     }
     const finalData = await sb.from('service_categories').select('*');
     console.log('Final categories:', JSON.stringify(finalData.data));
  }
  process.exit(0);
}
go();
