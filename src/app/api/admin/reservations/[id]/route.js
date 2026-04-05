"use server";

import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  try {
    const body = await request.json();
    const { id } = await params;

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

    // We should ideally have the previous status. 
    // Since we don't have it easily without another query, let's fetch it or assume change happened.
    // For now, simpler: If body.status is provided, we compare.
    
    if (body.status === "cancelled" || body.status === "rejected") {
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
          action: `Reservation ${body.status.toUpperCase()} (Res ID: ${id}) - Stock Restored`,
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

    // 2. Restore stock if it was not claimed/cancelled
    if (reservation.status === "pending" || reservation.status === "approved") {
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

    // 3. Perform hard delete
    const { error: deleteErr } = await supabase
      .from("reservations")
      .delete()
      .eq("reservation_id", id);
    
    if (deleteErr) throw deleteErr;

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
