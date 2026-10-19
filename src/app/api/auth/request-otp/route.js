import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req) {
  try {
    const supabase = getSupabaseAdmin();
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    if (!email) {
      return Response.json({ success: false, message: "Email is required." }, { status: 400 });
    }

    const { data: user, error: userError } = await supabase
      .from("users")
      .select("user_id")
      .ilike("email", email)
      .is("deleted_at", null)
      .maybeSingle();

    if (userError || !user) {
      return Response.json({ success: false, message: "Email not registered in the system." }, { status: 200 });
    }

    const { data: pending, error: pendingError } = await supabase
      .from("password_reset_requests")
      .select("request_id")
      .eq("user_id", user.user_id)
      .eq("status", "Pending")
      .maybeSingle();
    if (pendingError) throw pendingError;

    if (pending) {
      const { error } = await supabase
        .from("password_reset_requests")
        .update({ requested_at: new Date().toISOString() })
        .eq("request_id", pending.request_id);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("password_reset_requests")
        .insert({ user_id: user.user_id, status: "Pending" });
      if (error?.code === "23505") {
        // A concurrent request may have created the pending row after our lookup.
        const { data: racedRequest, error: racedLookupError } = await supabase
          .from("password_reset_requests")
          .select("request_id")
          .eq("user_id", user.user_id)
          .eq("status", "Pending")
          .single();
        if (racedLookupError) throw racedLookupError;
        const { error: updateError } = await supabase
          .from("password_reset_requests")
          .update({ requested_at: new Date().toISOString() })
          .eq("request_id", racedRequest.request_id);
        if (updateError) throw updateError;
      } else if (error) {
        throw error;
      }
    }

    return Response.json({ success: true, message: "OTP Requested Successfully" }, { status: 200 });
  } catch (error) {
    console.error("Request password reset error:", error);
    return Response.json({ message: "Failed to request password reset." }, { status: 500 });
  }
}
