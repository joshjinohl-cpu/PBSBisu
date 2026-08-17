import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";
// GET all services with categories
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("auxiliary_services")
      .select("*, service_categories(category_name)")
      .order("name");

    if (error) throw error;
    
    const mapped = data.map(s => ({
      ...s,
      category: s.service_categories?.category_name || "Others"
    }));
    return NextResponse.json(mapped);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    
    // Find category ID based on the input string to avoid hardcoding
    let catId = 3; // Fallback to 'Others'
    if (body.category) {
      const { data: catData } = await supabase
        .from('service_categories')
        .select('service_category_id')
        .ilike('category_name', body.category)
        .single();
      if (catData) catId = catData.service_category_id;
    }

    const { data, error } = await supabase
      .from("auxiliary_services")
      .insert([
        {
          name: body.name,
          description: body.description,
          price: body.price,
          service_category_id: catId,
          image_url: body.image_url,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
