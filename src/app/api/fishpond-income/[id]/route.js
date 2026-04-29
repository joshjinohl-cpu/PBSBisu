import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updatePayload = {};
    if (body.harvest_date !== undefined) updatePayload.harvest_date = body.harvest_date;
    if (body.species !== undefined) updatePayload.fish_type = body.species || null;
    
    // Handle weight and amount for price_per_kg calculation
    if (body.total_weight !== undefined || body.amount !== undefined) {
      // Need currents if partially provided? For simplicity, we assume frontend sends both or we use the payload
      const weight = body.total_weight !== undefined ? parseFloat(body.total_weight) : 0;
      const total_amt = body.amount !== undefined ? parseFloat(body.amount) : 0;
      updatePayload.quantity_kg = weight;
      updatePayload.price_per_kg = weight > 0 ? total_amt / weight : 0;
    }

    if (body.notes !== undefined) updatePayload.notes = body.notes || null;
    if (body.school_year_id !== undefined) updatePayload.school_year_id = body.school_year_id ? parseInt(body.school_year_id) : null;

    const { data, error } = await supabase
      .from("fishpond_income")
      .update(updatePayload)
      .eq("income_id", parseInt(id))
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    console.error(`PATCH /api/fishpond-income/${params.id} error:`, err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const { error } = await supabase
      .from("fishpond_income")
      .delete()
      .eq("income_id", parseInt(id));

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
