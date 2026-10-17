import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";
const MANAGERS = ["admin", "staff"];
const REV_STATUS_MAP = {
  "pending": 1, "accepted": 6, "rejected": 3
};

export async function PATCH(request, { params }) {
  try {
    await requireApiUser(request, MANAGERS);
    const { id } = await params;
    const body = await request.json();

    const statusTypeId = body.status_type_id ??
      (body.status ? REV_STATUS_MAP[body.status.toLowerCase()] : undefined);
    if (!Number.isInteger(statusTypeId) || !Object.values(REV_STATUS_MAP).includes(statusTypeId)) {
      return NextResponse.json({ error: "A valid inquiry status is required." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin()
      .from("service_inquiries")
      .update({ status_type_id: statusTypeId })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireApiUser(request, MANAGERS);
    const { id } = await params;
    const { error } = await getSupabaseAdmin()
      .from("service_inquiries")
      .delete()
      .eq("id", id);

    if (error) throw error;
    return NextResponse.json({ message: "Inquiry deleted" });
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
