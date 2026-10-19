import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { reservationChanges, lifecycleErrorStatus } from "@/lib/lifecycleValidation.mjs";

async function mutate(request, params, deleting) {
  try {
    const actor = await requireApiUser(request, ["admin", "staff"]);
    const { id } = await params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid reservation ID." }, { status: 400 });
    }
    const body = deleting ? {} : await request.json();
    let changes = {};
    try { if (!deleting) changes = reservationChanges(body); }
    catch (error) { return NextResponse.json({ error: error.message }, { status: 400 }); }
    const { data, error } = await getSupabaseAdmin().rpc("manage_reservation", {
      p_id: id, p_action: deleting ? "delete" : body.is_deleted === false ? "restore" : "update",
      p_changes: changes, p_actor: actor.userId,
    });
    if (error) throw error;
    const reservation = Array.isArray(data) ? data[0] : data;
    if (deleting) return NextResponse.json({ success: true });
    const { data: product } = await getSupabaseAdmin().from("products")
      .select("product_name").eq("product_id", reservation.product_id).maybeSingle();
    return NextResponse.json({ ...reservation, products: product });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: lifecycleErrorStatus(error) });
  }
}
export async function PATCH(request, { params }) { return mutate(request, params, false); }
export async function DELETE(request, { params }) { return mutate(request, params, true); }
