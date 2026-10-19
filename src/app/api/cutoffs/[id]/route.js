import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const { id } = await params;
    const body = await request.json();

    const updatePayload = {};
    if (body.cutoff_name !== undefined) updatePayload.cutoff_name = body.cutoff_name;
    if (body.start_date !== undefined) updatePayload.start_date = body.start_date;
    if (body.end_date !== undefined) updatePayload.end_date = body.end_date;
    if (body.school_year_id !== undefined) updatePayload.school_year_id = body.school_year_id ? parseInt(body.school_year_id) : null;
    if (body.notes !== undefined) updatePayload.notes = body.notes || null;
    if (body.status !== undefined) updatePayload.status = body.status;
    if (body.total_sales !== undefined) updatePayload.total_sales = parseFloat(body.total_sales);
    if (body.total_orders !== undefined) updatePayload.total_orders = parseInt(body.total_orders);
    if (body.cutoff_time !== undefined) updatePayload.cutoff_time = body.cutoff_time;

    const { data, error } = await supabase
      .from("cutoffs")
      .update(updatePayload)
      .eq("id", parseInt(id))
      .select("*, school_years(year_label)")
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const { id } = await params;
    const { error } = await supabase
      .from("cutoffs")
      .delete()
      .eq("id", parseInt(id));

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}
