import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// GET: All inquiries (for Admin)
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("service_inquiries")
      .select(`
        *,
        users:user_id (fullname, email),
        services:service_id (name, category, price)
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Create a new inquiry (for Customer)
export async function POST(request) {
  try {
    const body = await request.json();
    const { user_id, service_id, quantity, notes } = body;

    const { data, error } = await supabase
      .from("service_inquiries")
      .insert([
        { 
          user_id, 
          service_id, 
          quantity: parseInt(quantity) || 1, 
          notes,
          status: 'Pending'
        }
      ])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
