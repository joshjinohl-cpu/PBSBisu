import { hash } from "bcryptjs";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";

const STAFF_EMAIL_DOMAIN = "staff.pbsbisu.invalid";

export async function POST(request) {
  try {
    await requireApiUser(request, ["admin"]);

    const body = await request.json();
    const fullname = String(body.fullname || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const status = String(body.status || "active").trim().toLowerCase();
    const phone = String(body.phone || "").trim();

    if (!fullname || !username || !password) {
      return Response.json({ message: "Full name, username, and password are required." }, { status: 400 });
    }
    if (username.length < 4 || username.length > 50 || !/^[a-zA-Z0-9]+$/.test(username)) {
      return Response.json({ message: "Username must be 4–50 letters or numbers." }, { status: 400 });
    }
    if (password.length < 8) {
      return Response.json({ message: "Password must be at least 8 characters." }, { status: 400 });
    }
    if (!["active", "inactive"].includes(status)) {
      return Response.json({ message: "Status must be active or inactive." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: existingUsername, error: usernameError } = await supabase
      .from("users")
      .select("user_id")
      .eq("username", username)
      .maybeSingle();
    if (usernameError) throw usernameError;
    if (existingUsername) {
      return Response.json({ message: "Username is already taken." }, { status: 409 });
    }

    const { data: staffRole, error: roleError } = await supabase
      .from("user_roles")
      .select("user_role_id")
      .eq("role_name", "staff")
      .single();
    if (roleError || !staffRole) throw roleError || new Error("Staff role is not configured.");

    const nameParts = fullname.split(/\s+/);
    const fname = nameParts.shift();
    const lname = nameParts.pop() || "Staff";
    const mname = nameParts.length ? nameParts.join(" ") : null;
    const passwordHash = await hash(password, 10);

    const { data: user, error: insertError } = await supabase
      .from("users")
      .insert({
        fname,
        mname,
        lname,
        username,
        email: `${username}@${STAFF_EMAIL_DOMAIN}`,
        password: passwordHash,
        user_role_id: staffRole.user_role_id,
        status,
        email_verified: true,
        contact_number: phone || null,
      })
      .select("user_id, username, status")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return Response.json({ message: "Username is already taken." }, { status: 409 });
      }
      throw insertError;
    }

    return Response.json({ message: "Staff account created.", user }, { status: 201 });
  } catch (error) {
    if (error.status) return Response.json({ message: error.message }, { status: error.status });
    console.error("Create staff error:", error);
    return Response.json({ message: "Failed to create staff account." }, { status: 500 });
  }
}
