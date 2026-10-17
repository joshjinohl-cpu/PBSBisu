import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const [usersResult, ordersResult] = await Promise.all([
      supabase.from("users").select("user_id, fname, lname").order("fname"),
      supabase
        .from("orders")
        .select("order_id, total_amount, user_id, shipping_fee")
        .eq("is_deleted", false)
        .order("order_date", { ascending: false }),
    ]);

    if (usersResult.error) throw usersResult.error;
    if (ordersResult.error) throw ordersResult.error;

    return Response.json({ users: usersResult.data || [], orders: ordersResult.data || [] });
  } catch (error) {
    if (error?.name === "ApiAuthError") return apiAuthErrorResponse(error);
    console.error("GET /api/admin/receipts/options error:", error);
    return Response.json({ message: "Failed to load receipt options." }, { status: 500 });
  }
}
