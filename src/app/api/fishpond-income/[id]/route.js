import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updatePayload = {};
    if (body.harvest_date !== undefined) updatePayload.harvest_date = body.harvest_date;
    if (body.species !== undefined) updatePayload.species = body.species || null;
    if (body.total_weight !== undefined) updatePayload.total_weight = body.total_weight ? parseFloat(body.total_weight) : null;
    if (body.quantity !== undefined) updatePayload.quantity = body.quantity ? parseInt(body.quantity) : null;
    if (body.amount !== undefined) updatePayload.amount = body.amount ? parseFloat(body.amount) : null;
    if (body.unit !== undefined) updatePayload.unit = body.unit || "kg";
    if (body.notes !== undefined) updatePayload.notes = body.notes || null;
    if (body.school_year_id !== undefined) updatePayload.school_year_id = body.school_year_id ? parseInt(body.school_year_id) : null;
    if (body.is_active !== undefined) updatePayload.is_active = body.is_active ? 1 : 0;

    const { data, error } = await supabase
      .from("fishpond_income")
      .update(updatePayload)
      .eq("id", parseInt(id))
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const { error } = await supabase
      .from("fishpond_income")
      .delete()
      .eq("id", parseInt(id));

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
