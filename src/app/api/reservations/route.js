import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const authUser = await requireApiUser(req);
    const supabase = getSupabaseAdmin();
    const body = await req.json();
    const { product_id, quantity, pickup_date } = body;

    // 0. Validate required fields
    if (!product_id) {
      return NextResponse.json({ error: "No product linked to this announcement. Cannot reserve." }, { status: 400 });
    }
    const normalizedQuantity = Number(quantity);
    if (!Number.isInteger(normalizedQuantity) || normalizedQuantity < 1) {
      return NextResponse.json({ error: "Quantity must be a positive whole number." }, { status: 400 });
    }

    // 1. Check product if exists and has enough stock
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("product_id, product_name, stock_quantity, is_active, is_deleted")
      .eq("product_id", product_id)
      .single();

    if (productError || !product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    if (!product.is_active || product.is_deleted) {
      return NextResponse.json({ error: "Product is not available for reservation." }, { status: 400 });
    }

    // 2. I-save ang reservation
    const { data: reservation, error: resError } = await supabase
      .from("reservations")
      .insert([{
        user_id: authUser.userId,
        product_id,
        quantity: normalizedQuantity,
        pickup_date,
        status_type_id: 1
      }])
      .select()
      .single();

    if (resError) throw resError;

    // 3. Decrement stock in products table immediately
    const newStock = Math.max(0, (product.stock_quantity || 0) - normalizedQuantity);
    await supabase
      .from("products")
      .update({ stock_quantity: newStock })
      .eq("product_id", product_id);

    // 4. Log in inventory_log
    await supabase
      .from("inventory_log")
      .insert([{
        product_id: product_id,
        quantity_change: -normalizedQuantity,
        action: `Reservation Placed (Res ID: ${reservation.reservation_id})`,
      }]);

    // 5. Mag-insert ng notification para kay Admin
    await supabase.from("notifications").insert([{
      title: "New Reservation!",
      message: `New reservation for ${product.product_name} on ${new Date(pickup_date).toLocaleDateString()}`,
      user_id: 1 // Palitan ng actual Admin ID
    }]);

    return NextResponse.json({ success: true, data: reservation }, { status: 201 });

  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
