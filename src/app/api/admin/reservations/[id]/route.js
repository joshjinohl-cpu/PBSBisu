"use server";

import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

const REV_STATUS_MAP = {
  "pending": 1, "rejected": 3, "approved": 6, "claimed": 14
};
const STATUS_LABEL_MAP = {
  1: "pending", 3: "rejected", 6: "approved", 14: "claimed"
};
const REV_PAY_MAP = {
  "Pending": 1, "Paid": 15
};

export async function PATCH(request, { params }) {
  try {
    const body = await request.json();
    const { id } = await params;
    const reqStatus = body.status;

    // Map strings to integer foreign keys correctly
    if (body.status) {
       body.status_type_id = REV_STATUS_MAP[body.status.toLowerCase()] || 1;
       delete body.status;
    }
    if (body.payment_status) {
       body.payment_status_type_id = REV_PAY_MAP[body.payment_status] || 1;
       delete body.payment_status;
    }

    const { data: updatedReservation, error: updateError } = await supabase
      .from("reservations")
      .update(body)
      .eq("reservation_id", id)
      .select(`*, products(product_name)`)
      .single();
    if (updateError) throw updateError;

    // Handle stock restoration if status changes TO 'cancelled' or 'rejected'
    // or stock reduction if status changes FROM 'cancelled' or 'rejected' back to active.
    
    // 1. Fetch the OLD state to compare (we need product_id and quantity)
    // Actually, we can just use the updatedReservation since it has the product_id
    const { product_id, quantity, status: newStatus } = updatedReservation;

    // Process stock restoration if the request EXACTLY transitions the status to 'rejected' or 'cancelled'
    // Do NOT trigger this if only payment_status is toggled!
    const toggledStatus = reqStatus ? reqStatus.toLowerCase() : null;

    if (toggledStatus === "cancelled" || toggledStatus === "rejected") {
      // Restore stock
      const { data: productData } = await supabase
        .from("products")
        .select("stock_quantity")
        .eq("product_id", product_id)
        .single();
      
      if (productData) {
        await supabase
          .from("products")
          .update({ stock_quantity: (productData.stock_quantity || 0) + quantity })
          .eq("product_id", product_id);

        await supabase.from("inventory_log").insert([{
          product_id,
          quantity_change: quantity,
          action: `Reservation ${toggledStatus.toUpperCase()} (Res ID: ${id}) - Stock Restored`,
        }]);
      }
    }

    return NextResponse.json(updatedReservation);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;

    // 1. Fetch reservation to check status and product_id
    const { data: reservation, error: fetchErr } = await supabase
      .from("reservations")
      .select("*")
      .eq("reservation_id", id)
      .single();

    if (fetchErr || !reservation) throw new Error("Reservation not found.");

    // The database stores reservation status as status_type_id, not status text.
    const reservationStatus = STATUS_LABEL_MAP[reservation.status_type_id] || "pending";

    // 2. Restore stock if it was not claimed/cancelled
    if (reservationStatus === "pending" || reservationStatus === "approved") {
      const { data: productData } = await supabase
        .from("products")
        .select("stock_quantity")
        .eq("product_id", reservation.product_id)
        .single();
      
      if (productData) {
        await supabase
          .from("products")
          .update({ stock_quantity: (productData.stock_quantity || 0) + reservation.quantity })
          .eq("product_id", reservation.product_id);

        await supabase.from("inventory_log").insert([{
          product_id: reservation.product_id,
          quantity_change: reservation.quantity,
          action: `Reservation Deleted (Res ID: ${id}) - Stock Restored`,
        }]);
      }
    }

    // 3. Perform soft delete instead of hard delete to support Trash & Archive
    const { error: deleteErr } = await supabase
      .from("reservations")
      .update({ is_deleted: true, deleted_at: new Date().toISOString() })
      .eq("reservation_id", id);
    
    if (deleteErr) throw deleteErr;

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
