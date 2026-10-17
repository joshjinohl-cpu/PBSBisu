import { NextResponse } from "next/server";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

// PATCH — update an existing announcement
export async function PATCH(request, { params }) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const { id } = await params;
    const body = await request.json();

    // Update announcement — removed estimated_stock, stock is managed by products table
    const { data, error } = await supabase
      .from("announcements")
      .update({
        title: body.title || null,
        message: body.message,
        announcement_type_id: body.announcement_type === "harvest_update" ? 1 : (body.announcement_type === "general" ? 2 : 2),
        status_type_id: body.status === "archived" ? 5 : (body.status === "active" ? 7 : 7),
        product_id: body.product_id || null,
        service_id: body.service_id || null,
        available_date: body.available_date || null,
        max_reservation_limit: body.max_reservation_limit || null,
        preorder_deadline: body.preorder_deadline || null,
        is_reservation_enabled: body.is_reservation_enabled || false,
        target_audience: body.target_audience || 'all',
      })
      .eq("announcement_id", id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}

// DELETE — soft delete moves to archive, hard delete removes permanently
export async function DELETE(request, { params }) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const permanent = searchParams.get("permanent") === "true";

    if (permanent) {
      // Hard delete — permanently removes the announcement from database
      const { error } = await supabase
        .from("announcements")
        .delete()
        .eq("announcement_id", id);

      if (error) throw error;
    } else {
      // Soft delete — moves announcement to archive instead of deleting
      const { error } = await supabase
        .from("announcements")
        .update({
          status_type_id: 5, // 5 = archived
          is_deleted: true,
          deleted_at: new Date().toISOString()
        })
        .eq("announcement_id", id);

      if (error) throw error;
    }

    return NextResponse.json({ 
      success: true, 
      hardDelete: permanent 
    });
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}
