import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// GET: Kunin lahat ng reservations (para sa Admin Table)
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("reservations")
      .select(`
        *,
        users (fullname, email),
        products (product_name, unit)
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PATCH: Pag-approve o Reject ng reservation
// Gawin ito sa: app/api/admin/reservations/[id]/route.js (Dynamic Route)