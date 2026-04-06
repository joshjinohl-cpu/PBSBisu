import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";
export async function GET() {
  const CAT_MAP = { 1: "School Supplies", 2: "Binding", 3: "Others", 4: "Printing" };
  try {
    const { data, error } = await supabase
      .from("auxiliary_services")
      .select("*")
      .order("name");

    if (error) throw error;
    
    const mapped = data.map(s => ({
      ...s,
      category: CAT_MAP[s.service_category_id] || "Others"
    }));
    return NextResponse.json(mapped);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  const REV_CAT_MAP = { "School Supplies": 1, "Binding": 2, "Others": 3, "Printing": 4 };
  try {
    const body = await request.json();
    const { data, error } = await supabase
      .from("auxiliary_services")
      .insert([
        {
          name: body.name,
          description: body.description,
          price: body.price,
          service_category_id: REV_CAT_MAP[body.category] || 3,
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
