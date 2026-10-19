import { requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { schoolYearChanges, lifecycleErrorStatus } from "@/lib/lifecycleValidation.mjs";
import { NextResponse } from "next/server";
async function mutate(request, params, deleting) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const { id } = await params;
    const parsedId = Number(id);
    if (!Number.isSafeInteger(parsedId) || parsedId <= 0 || parsedId > 2147483647) {
      return NextResponse.json({ error: "Invalid school year ID." }, { status: 400 });
    }
    let changes;
    if (!deleting) {
      try { changes = schoolYearChanges(await request.json()); }
      catch (error) { return NextResponse.json({ error: error.message }, { status: 400 }); }
    }
    const { data, error } = await getSupabaseAdmin().rpc(deleting ? "delete_school_year" : "save_school_year",
      deleting ? { p_id: parsedId } : { p_id: parsedId, p_changes: changes });
    if (error) throw error;
    return NextResponse.json(deleting ? { success: true } : Array.isArray(data) ? data[0] : data);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: lifecycleErrorStatus(error) });
  }
}
export async function PATCH(request, { params }) { return mutate(request, params, false); }
export async function DELETE(request, { params }) { return mutate(request, params, true); }
