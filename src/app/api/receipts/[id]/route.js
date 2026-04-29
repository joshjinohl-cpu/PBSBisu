import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  const { id } = await params;
  try {
    const body = await request.json();

    const updatePayload = {};
    if (body.receipt_number !== undefined) updatePayload.receipt_number = body.receipt_number;
    if (body.amount !== undefined) updatePayload.amount = parseFloat(body.amount);
    if (body.payment_method !== undefined) updatePayload.payment_method = body.payment_method || null;
    if (body.customer_name !== undefined) updatePayload.customer_name = body.customer_name || null;
    if (body.items_summary !== undefined) updatePayload.items_summary = body.items_summary || null;
    if (body.notes !== undefined) updatePayload.notes = body.notes || null;
    if (body.order_id !== undefined) updatePayload.order_id = body.order_id ? parseInt(body.order_id) : null;

    const { data, error } = await supabase
      .from("receipts")
      .update(updatePayload)
      .eq("id", parseInt(id))
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    console.error(`PATCH /api/receipts/${id} error:`, err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { id } = await params;
  try {
    const { error } = await supabase
      .from("receipts")
      .delete()
      .eq("id", parseInt(id));

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(`DELETE /api/receipts/${id} error:`, err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
