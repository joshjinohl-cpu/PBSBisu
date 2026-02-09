import { supabase } from '@/lib/supabase';

export async function GET() {
  try {
    const { data, error } = await supabase.from('test_table').select('*').limit(1);

    if (error) throw error;

    return Response.json({ message: "Supabase connected successfully!", data });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}