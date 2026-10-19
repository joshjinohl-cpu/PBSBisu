import { requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { schoolYearChanges, lifecycleErrorStatus } from "@/lib/lifecycleValidation.mjs";
import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// GET: Fetch all school years
export async function GET(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const { data, error } = await getSupabaseAdmin()
      .from("school_years")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}

// Create and activate in one transaction.
export async function POST(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    let changes;
    try { changes = schoolYearChanges(await request.json(), true); }
    catch (error) { return NextResponse.json({ error: error.message }, { status: 400 }); }
    const { data, error } = await getSupabaseAdmin().rpc("save_school_year", { p_id: null, p_changes: changes });
    if (error) throw error;
    return NextResponse.json(Array.isArray(data) ? data[0] : data, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: lifecycleErrorStatus(error) });
  }
}
