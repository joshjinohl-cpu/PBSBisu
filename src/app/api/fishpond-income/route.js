import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("fishpond_income")
      .select("*, school_years(year_label)")
      .order("harvest_date", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { harvest_date, species, total_weight, quantity, amount, unit, notes, school_year_id } = body;

    if (!harvest_date) return NextResponse.json({ error: "harvest_date is required" }, { status: 400 });

    const { data, error } = await supabase
      .from("fishpond_income")
      .insert([{
        harvest_date,
        species: species || null,
        total_weight: total_weight ? parseFloat(total_weight) : null,
        quantity: quantity ? parseInt(quantity) : null,
        amount: amount ? parseFloat(amount) : null,
        unit: unit || "kg",
        notes: notes || null,
        school_year_id: school_year_id ? parseInt(school_year_id) : null,
        is_active: 1
      }])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
