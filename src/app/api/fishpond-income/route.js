import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("fishpond_income")
      .select("income_id, harvest_date, fish_type, quantity_kg, price_per_kg, notes, school_year_id, school_years(year_label)")
      .order("harvest_date", { ascending: false });

    if (error) throw error;

    const processedData = (data || []).map(item => ({
      ...item,
      total_amount: (item.quantity_kg || 0) * (item.price_per_kg || 0)
    }));

    return NextResponse.json(processedData);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { harvest_date, species, total_weight, quantity, amount, unit, notes, school_year_id } = body;

    if (!harvest_date) return NextResponse.json({ error: "harvest_date is required" }, { status: 400 });

    const weight = parseFloat(total_weight) || 0;
    const total_amt = parseFloat(amount) || 0;
    const price_per_kg = weight > 0 ? total_amt / weight : 0;

    // Schema alignment: species -> fish_type, total_weight -> quantity_kg
    // metadata preserved in notes
    const metadata = `Qty: ${quantity || 0} ${unit || 'pcs'}`;
    const finalNotes = notes ? `${notes}\n\n[Metadata] ${metadata}` : metadata;

    const { data, error } = await supabase
      .from("fishpond_income")
      .insert([{
        harvest_date,
        fish_type: species || null,
        quantity_kg: weight,
        price_per_kg: price_per_kg,
        notes: finalNotes,
        school_year_id: school_year_id ? parseInt(school_year_id) : null
      }])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("POST /api/fishpond-income error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
