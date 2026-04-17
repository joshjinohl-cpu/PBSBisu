import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// PATCH: Update a fund entry
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updatePayload = {};
    if (body.fund_name !== undefined) updatePayload.fund_name = body.fund_name;
    if (body.description !== undefined) updatePayload.description = body.description || null;
    if (body.type !== undefined) updatePayload.type = body.type;
    if (body.amount !== undefined) updatePayload.amount = body.amount ? parseFloat(body.amount) : null;
    if (body.date !== undefined) updatePayload.date = body.date || null;
    if (body.school_year_id !== undefined) updatePayload.school_year_id = body.school_year_id ? parseInt(body.school_year_id) : null;
    if (body.notes !== undefined) updatePayload.notes = body.notes || null;
    if (body.is_active !== undefined) updatePayload.is_active = body.is_active ? 1 : 0;

    const { data, error } = await supabase
      .from("funds")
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

// DELETE: Remove a fund entry
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const { error } = await supabase
      .from("funds")
      .delete()
      .eq("id", parseInt(id));

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
