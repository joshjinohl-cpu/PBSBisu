import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// PATCH: Update a school year
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    // If marking as active, deactivate all others first
    if (body.is_active) {
      await supabase.from("school_years").update({ is_active: 0 }).neq("school_year_id", parseInt(id));
    }

    const updatePayload = {};
    if (body.year_label !== undefined) updatePayload.year_label = body.year_label;
    if (body.start_date !== undefined) updatePayload.start_date = body.start_date || null;
    if (body.end_date !== undefined) updatePayload.end_date = body.end_date || null;
    if (body.is_active !== undefined) updatePayload.is_active = body.is_active ? 1 : 0;

    const { data, error } = await supabase
      .from("school_years")
      .update(updatePayload)
      .eq("school_year_id", parseInt(id))
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE: Remove a school year
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const { error } = await supabase
      .from("school_years")
      .delete()
      .eq("school_year_id", parseInt(id));

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
