import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const body = await req.json();
    const { user_id, product_id, quantity, pickup_date } = body;

    // 1. Check product if exists and has enough stock
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("product_id, product_name, stock_quantity, status")
      .eq("product_id", product_id)
      .single();

    if (productError || !product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    if (product.status.toLowerCase() !== "active") {
      return NextResponse.json({ error: "Product is not available for reservation." }, { status: 400 });
    }

    // 2. Check kung may sapat na stock
    const { data: existingReservations, error: countError } = await supabase
      .from("reservations")
      .select("quantity")
      .eq("product_id", product_id)
      .eq("status", "pending");

    if (countError) throw countError;

    const totalReserved = (existingReservations || []).reduce(
      (sum, res) => sum + (res.quantity || 0), 0
    );

    if (totalReserved + quantity > product.stock_quantity) {
      return NextResponse.json({
        error: `Not enough stock. Only ${product.stock_quantity - totalReserved} units remaining.`
      }, { status: 400 });
    }

    // 3. I-save ang reservation
    const { data, error } = await supabase
      .from("reservations")
      .insert([{
        user_id,
        product_id,
        quantity,
        pickup_date,
        status: "pending"
      }])
      .select();

    if (error) throw error;

    // 4. Mag-insert ng notification para kay Admin
    await supabase.from("notifications").insert([{
      title: "New Reservation!",
      message: `May bagong reservation para sa ${product.product_name} sa ${new Date(pickup_date).toLocaleDateString()}`,
      user_id: 1 // Palitan ng actual Admin ID
    }]);

    return NextResponse.json({ success: true, data }, { status: 201 });

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}