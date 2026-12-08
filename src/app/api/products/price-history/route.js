import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const { data, error } = await getSupabaseAdmin()
      .from("product_price_history")
      .select("price_history_id, product_id, product_name_snapshot, old_price, new_price, changed_at")
      .order("changed_at", { ascending: false })
      .limit(500);

    if (error) throw error;
    return Response.json(data || []);
  } catch (error) {
    if (error?.name === "ApiAuthError") return apiAuthErrorResponse(error);
    console.error("Price history fetch failed:", error.message);
    return Response.json({ error: "Unable to load price history." }, { status: 500 });
  }
}
