import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";
const MANAGERS = ["admin", "staff"];
const REV_STATUS_MAP = {
  pending: 1,
  accepted: 21,
  rejected: 3,
  completed: 20,
};

export async function PATCH(request, { params }) {
  try {
    await requireApiUser(request, MANAGERS);
    const { id } = await params;
    const body = await request.json();

    const statusName = typeof body.status === "string" ? body.status.toLowerCase() : null;
    const statusTypeId = statusName ? REV_STATUS_MAP[statusName] : body.status_type_id;
    if (!Number.isInteger(statusTypeId) || !Object.values(REV_STATUS_MAP).includes(statusTypeId)
      || (body.status_type_id !== undefined && body.status_type_id !== statusTypeId)) {
      return NextResponse.json({ error: "A valid inquiry status is required." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin()
      .from("service_inquiries")
      .update({ status_type_id: statusTypeId })
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Service inquiry not found." }, { status: 404 });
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
