import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req) {
  try {
    const supabase = getSupabaseAdmin();
    const { email } = await req.json();

    // Verify if user exists
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", email)
      .single();

    if (userError || !user) {
      return Response.json({ success: false, message: "Email not registered in the system." }, { status: 200 });
    }

    // Update the user's otp_request_status and requested_at
    const { error: updateError } = await supabase
      .from("users")
      .update({ 
        otp_request_status: "Pending",
        otp_requested_at: new Date().toISOString()
      })
      .eq("email", email);

    if (updateError) {
      console.error(updateError);
      return Response.json({ message: "Failed to request OTP" }, { status: 500 });
    }

    return Response.json({ success: true, message: "OTP Requested Successfully" }, { status: 200 });

  } catch (error) {
    return Response.json({ message: "Internal server error" }, { status: 500 });
  }
}
