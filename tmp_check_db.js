
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkTable() {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error fetching announcements:', error);
  } else {
    console.log('Successfully fetched announcements:', data);
    if (data.length > 0) {
      console.log('Columns:', Object.keys(data[0]));
    }
  }
}

checkTable();
