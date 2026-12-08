import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const { id } = await params;
    const body = await request.json();

    const { data: currentCredit, error: currentCreditError } = await supabase
      .from("credits")
      .select("id, order_id, total_amount, amount_paid")
      .eq("id", parseInt(id))
      .single();
    if (currentCreditError) throw currentCreditError;

    const updatePayload = {};
    let linkedProduct = null;
    if (body.user_id !== undefined) updatePayload.user_id = body.user_id ? parseInt(body.user_id) : null;
    if (body.order_id !== undefined) updatePayload.order_id = body.order_id ? parseInt(body.order_id) : null;
    if (body.credit_date !== undefined) updatePayload.credit_date = body.credit_date;
    if (body.product_id !== undefined) {
      if (body.product_id) {
        const { data: prod, error: productError } = await supabase
          .from("products")
          .select("product_name, price, unit")
          .eq("product_id", parseInt(body.product_id))
          .single();
        if (productError) throw productError;
        linkedProduct = prod;
        if (prod) {
          updatePayload.product_name = prod.product_name;
          if (body.unit === undefined) updatePayload.unit = prod.unit || "kg";
        }
      } else {
        updatePayload.product_name = null;
      }
    } else if (body.product_name !== undefined) {
      updatePayload.product_name = body.product_name || null;
    }
    if (body.quantity !== undefined) updatePayload.quantity = body.quantity ? parseFloat(body.quantity) : null;
    if (body.unit !== undefined) updatePayload.unit = body.unit || linkedProduct?.unit || "kg";
    if (body.unit_price !== undefined) {
      updatePayload.unit_price = body.unit_price !== null && body.unit_price !== ""
        ? parseFloat(body.unit_price)
        : linkedProduct?.price ?? null;
    } else if (body.product_id !== undefined && body.product_id) {
      updatePayload.unit_price = linkedProduct?.price ?? null;
    }
    if (body.total_amount !== undefined) updatePayload.total_amount = parseFloat(body.total_amount);
    if (body.amount_paid !== undefined) updatePayload.amount_paid = parseFloat(body.amount_paid);
    const nextTotal = Number(updatePayload.total_amount ?? currentCredit.total_amount);
    const nextPaid = Number(updatePayload.amount_paid ?? currentCredit.amount_paid ?? 0);
    const paymentChanged = body.total_amount !== undefined || body.amount_paid !== undefined || body.is_paid !== undefined;
    const isFullyPaid = nextTotal > 0 && nextPaid >= nextTotal;
    if (paymentChanged) {
      updatePayload.is_paid = isFullyPaid;
      updatePayload.paid_date = isFullyPaid
        ? (body.paid_date || new Date().toISOString().split("T")[0])
        : null;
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

    // A credit order becomes Paid only after its linked credit is fully settled.
    if (data.order_id) {
      const { data: linkedOrder, error: linkedOrderError } = await supabase
        .from("orders")
        .select("order_id, payment_method_id, status_type_id")
        .eq("order_id", data.order_id)
        .maybeSingle();
      if (linkedOrderError) throw linkedOrderError;
      if (linkedOrder?.payment_method_id === 5) {
        if (isFullyPaid) {
          const { error: syncError } = await supabase
            .from("orders")
            .update({ status_type_id: 15, payment_status_type_id: 15 })
            .eq("order_id", linkedOrder.order_id);
          if (syncError) throw syncError;
        } else if (linkedOrder.status_type_id === 15) {
          const { error: syncError } = await supabase
            .from("orders")
            .update({ status_type_id: 1, payment_status_type_id: 1 })
            .eq("order_id", linkedOrder.order_id);
          if (syncError) throw syncError;
        }
      }
    }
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
