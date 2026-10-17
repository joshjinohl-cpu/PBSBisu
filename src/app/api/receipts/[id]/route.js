import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

const RECEIPT_MANAGERS = ["admin", "staff"];

export async function PATCH(request, { params }) {
  try {
    await requireApiUser(request, RECEIPT_MANAGERS);
    const { id } = await params;
    const body = await request.json();

    const updatePayload = {};
    if (body.receipt_number !== undefined) updatePayload.receipt_number = body.receipt_number;
    if (body.amount !== undefined) updatePayload.amount = parseFloat(body.amount);
    if (body.payment_method !== undefined) updatePayload.payment_method = body.payment_method || null;
    if (body.customer_name !== undefined) updatePayload.customer_name = body.customer_name || null;
    if (body.items_summary !== undefined) updatePayload.items_summary = body.items_summary || null;
    if (body.notes !== undefined) updatePayload.notes = body.notes || null;
    if (body.order_id !== undefined) updatePayload.order_id = body.order_id ? parseInt(body.order_id) : null;

    const { data, error } = await getSupabaseAdmin()
      .from("receipts")
      .update(updatePayload)
      .eq("id", parseInt(id))
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    console.error(`PATCH /api/receipts/${id} error:`, err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireApiUser(request, RECEIPT_MANAGERS);
    const { id } = await params;
    const { error } = await getSupabaseAdmin()
      .from("receipts")
      .delete()
      .eq("id", parseInt(id));

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    console.error(`DELETE /api/receipts/${id} error:`, err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
