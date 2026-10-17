import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(req) {
  try {
    await requireApiUser(req, ["admin"]);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("users")
      .select("user_id, email, otp_request_status, otp_requested_at")
      .not("otp_request_status", "is", null)
      .order("otp_requested_at", { ascending: false });

    if (error) {
      console.error("Supabase error fetching OTP requests:", error);
      return Response.json({ message: "Failed to fetch requests", details: error.message }, { status: 500 });
    }

    const mappedData = data.map(req => ({
      id: req.user_id,
      email: req.email,
      status: req.otp_request_status,
      requested_at: req.otp_requested_at
    }));

    return Response.json(mappedData, { status: 200 });
  } catch (error) {
    if (error?.name === "ApiAuthError") return apiAuthErrorResponse(error);
    return Response.json({ message: "Internal server error" }, { status: 500 });
  }
}
