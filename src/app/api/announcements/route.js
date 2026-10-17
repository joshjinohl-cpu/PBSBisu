import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const body = await request.json();

    // Insert new announcement without estimated_stock (stock is managed by products table)
    const { data, error } = await getSupabaseAdmin()
      .from("announcements")
      .insert([{
        title: body.title || null,
        message: body.message,
        announcement_type_id: body.announcement_type === "harvest_update" ? 1 : 2,
        status_type_id: 7, // Maps to 'active' in restored lookup table
        product_id: body.product_id || null,
        service_id: body.service_id || null,
        available_date: body.available_date || null,
        max_reservation_limit: body.max_reservation_limit || null,
        preorder_deadline: body.preorder_deadline || null,
        is_reservation_enabled: body.is_reservation_enabled || false,
        target_audience: body.target_audience || 'all',
      }])
      .select()
      .single();

    if (error) {
      console.error("Supabase Insert Error:", error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function GET() {
  try {
    // Fetch only active announcements ordered by newest first
    const { data, error } = await getSupabaseAdmin()
      .from("announcements")
      .select("*")
      .eq("is_deleted", false)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
