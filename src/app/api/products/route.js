import { supabase } from '@/lib/supabase';

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('products') // Siguraduhing 'products' ang name sa Supabase
      .select('*');

    if (error) throw error;
    return Response.json(data, { status: 200 });
  } catch (error) {
    return Response.json({ message: error.message }, { status: 500 });
  }
}