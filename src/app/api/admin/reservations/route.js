import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";
const STATUS_MAP = {
  1: "pending", 4: "pending", 9: "cancelled", 3: "rejected", 6: "approved", 14: "claimed"
};
const PAYMENT_STATUS_MAP = {
  1: "Pending", 15: "Paid"
};

// GET: Kunin lahat ng reservations (para sa Admin Table)
export async function GET(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("reservations")
      .select(`
        *,
        users (fname, mname, lname, ext, email),
        products (product_name, unit)
      `)
      .eq("is_deleted", false)
      .order("created_at", { ascending: false });

    if (error) throw error;
    
    const mapped = data.map(item => ({
       ...item,
       status: STATUS_MAP[item.status_type_id] || "pending",
       payment_status: PAYMENT_STATUS_MAP[item.payment_status_type_id] || "Pending",
       users: item.users ? { ...item.users, fullname: [item.users.fname, item.users.mname, item.users.lname, item.users.ext].filter(Boolean).join(" ") } : null
    }));
    
    return NextResponse.json(mapped);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}

// PATCH: Pag-approve o Reject ng reservation
// Gawin ito sa: app/api/admin/reservations/[id]/route.js (Dynamic Route)