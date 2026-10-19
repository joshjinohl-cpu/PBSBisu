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
    if (!Number.isSafeInteger(normalizedQuantity) || normalizedQuantity < 1 || normalizedQuantity > 2147483647) {
      return NextResponse.json({ error: "Quantity must be a positive whole number." }, { status: 400 });
    }

    const normalizedProductId = Number(product_id);
    if (!Number.isSafeInteger(normalizedProductId) || normalizedProductId < 1 || normalizedProductId > 2147483647) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }
    if (pickup_date && !Number.isFinite(Date.parse(pickup_date))) {
      return NextResponse.json({ error: "Invalid pickup date." }, { status: 400 });
    }

    // PostgreSQL locks the product and commits all three writes together.
    const { data: createdReservation, error: resError } = await supabase.rpc("create_product_reservation", {
      p_user_id: authUser.userId,
      p_product_id: normalizedProductId,
      p_quantity: normalizedQuantity,
      p_pickup_date: pickup_date || null,
    });
    if (resError) {
      if (resError.code === "22023") {
        return NextResponse.json({ error: resError.message }, { status: 409 });
      }
      throw resError;
    }
    const reservation = Array.isArray(createdReservation) ? createdReservation[0] : createdReservation;

    // Notifications are best effort; a notification failure must not invite a retry
    // of a reservation that has already committed. Resolve actual admin IDs.
    try {
      const { data: admins, error: adminError } = await supabase.from("users")
        .select("user_id, user_roles!inner(role_name)")
        .eq("user_roles.role_name", "admin").is("deleted_at", null);
      if (adminError) throw adminError;
      if (admins?.length) {
        const { error: notificationError } = await supabase.from("notifications").insert(admins.map(admin => ({
          title: "New Reservation!",
          message: `New reservation ${reservation.reservation_id}; quantity: ${normalizedQuantity}.`,
          user_id: admin.user_id,
        })));
        if (notificationError) throw notificationError;
      }
    } catch (notificationError) {
      console.error("Reservation notification failed:", notificationError.message);
    }

    return NextResponse.json({ success: true, data: reservation }, { status: 201 });

  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
