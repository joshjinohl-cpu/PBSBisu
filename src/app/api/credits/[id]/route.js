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
    if (body.user_id !== undefined) updatePayload.user_id = body.user_id ? parseInt(body.user_id) : null;
    if (body.order_id !== undefined) updatePayload.order_id = body.order_id ? parseInt(body.order_id) : null;
    if (body.credit_date !== undefined) updatePayload.credit_date = body.credit_date;
    if (body.product_id !== undefined) {
      if (body.product_id) {
        const { data: prod } = await supabase
          .from("products")
          .select("product_name")
          .eq("product_id", parseInt(body.product_id))
          .single();
        if (prod) {
          updatePayload.product_name = prod.product_name;
        }
      } else {
        updatePayload.product_name = null;
      }
    } else if (body.product_name !== undefined) {
      updatePayload.product_name = body.product_name || null;
    }
    if (body.quantity !== undefined) updatePayload.quantity = body.quantity ? parseFloat(body.quantity) : null;
    if (body.unit !== undefined) updatePayload.unit = body.unit || "kg";
    if (body.unit_price !== undefined) updatePayload.unit_price = body.unit_price ? parseFloat(body.unit_price) : null;
    if (body.total_amount !== undefined) updatePayload.total_amount = parseFloat(body.total_amount);
    if (body.amount_paid !== undefined) {
      updatePayload.amount_paid = parseFloat(body.amount_paid);
      // Auto-mark as paid if amount_paid >= total_amount
      if (body.total_amount !== undefined) {
        updatePayload.is_paid = parseFloat(body.amount_paid) >= parseFloat(body.total_amount);
      }
    }
    if (body.is_paid !== undefined) {
      updatePayload.is_paid = body.is_paid;
      if (body.is_paid) updatePayload.paid_date = new Date().toISOString().split("T")[0];
    }
    if (body.paid_date !== undefined) updatePayload.paid_date = body.paid_date;
    if (body.notes !== undefined) updatePayload.notes = body.notes || null;
    if (body.school_year_id !== undefined) updatePayload.school_year_id = body.school_year_id ? parseInt(body.school_year_id) : null;

    const { data, error } = await supabase
      .from("credits")
      .update(updatePayload)
      .eq("id", parseInt(id))
      .select("*, users(fname, mname, lname, ext), school_years(year_label)")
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
      .from("credits")
      .delete()
      .eq("id", parseInt(id));

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}
