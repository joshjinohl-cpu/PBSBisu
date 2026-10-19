import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(request) {
  try {
    await requireApiUser(request, ["admin"]);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("password_reset_requests")
      .select(`
        request_id, user_id, status, requested_at, resolved_at,
        users!password_reset_requests_user_id_fkey(email)
      `)
      .order("requested_at", { ascending: false });

    if (error) throw error;

    return Response.json((data || []).map((item) => ({
      id: item.request_id,
      user_id: item.user_id,
      email: item.users?.email || "Account unavailable",
      status: item.status,
      requested_at: item.requested_at,
      resolved_at: item.resolved_at,
    })));
  } catch (error) {
    if (error?.name === "ApiAuthError") return apiAuthErrorResponse(error);
    console.error("GET /api/admin/otp-requests error:", error);
    return Response.json({ message: "Failed to fetch password reset requests." }, { status: 500 });
  }
}
