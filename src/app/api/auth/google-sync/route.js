import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "@/lib/jwtSecret";

export async function POST(req) {
  try {
    const supabase = getSupabaseAdmin();
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return Response.json({ message: "Missing or invalid authorization token" }, { status: 401 });
    }

    const token = authHeader.slice("Bearer ".length);
    const { data: { user: googleUser }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !googleUser) {
      return Response.json({ message: "Invalid Google session" }, { status: 401 });
    }

    const googleIdentity = googleUser.identities?.find((identity) => identity.provider === "google");
    const verifiedEmail = googleIdentity?.identity_data?.email_verified === true;
    const email = googleUser.email?.trim().toLowerCase();
    const identityEmail = googleIdentity?.identity_data?.email?.trim().toLowerCase();

    if (!verifiedEmail || !email || identityEmail !== email) {
      return Response.json(
        { code: "UNVERIFIED_GOOGLE_EMAIL", message: "Google did not confirm this email address. Use a verified Google account." },
        { status: 403 }
      );
    }

    const { data: user, error: userError } = await supabase
      .from("users")
      .select(`
        user_id, email, fname, mname, lname, ext, address, contact_number,
        email_verified, status, user_role_id,
        user_roles!inner(role_name)
      `)
      .eq("email", email)
      .maybeSingle();

    if (userError) {
      console.error("Google account lookup error:", userError);
      return Response.json({ message: "Unable to look up this account. Please try again." }, { status: 500 });
    }

    if (!user) {
      const { data: linkedAccount, error: linkedAccountError } = await supabase
        .from("user_google_identities")
        .select("user_id")
        .eq("google_auth_user_id", googleUser.id)
        .maybeSingle();

      if (linkedAccountError) {
        console.error("Google identity lookup error:", linkedAccountError);
        return Response.json({ message: "Unable to verify this Google account. Please try again." }, { status: 500 });
      }

      if (linkedAccount) {
        return Response.json(
          { code: "GOOGLE_EMAIL_MISMATCH", message: "The verified Google email must match the email on your registered account." },
          { status: 403 }
        );
      }

      const { error: deleteAuthUserError } = await supabase.auth.admin.deleteUser(googleUser.id);
      if (deleteAuthUserError) {
        console.error("Could not remove unregistered Google identity:", deleteAuthUserError);
        return Response.json(
          { message: "Unable to finish sign-in. Please try again." },
          { status: 500 }
        );
      }

      return Response.json(
        { code: "NO_ACCOUNT", message: "No account found. Please register first.", email },
        { status: 404 }
      );
    }

    if (!user.email_verified) {
      return Response.json(
        { code: "EMAIL_VERIFICATION_REQUIRED", message: "Please verify your registered email before signing in." },
        { status: 403 }
      );
    }

    const roleName = user.user_roles?.role_name?.toLowerCase();
    if (!roleName) {
      console.error("Google account has no assigned role:", user.user_id);
      return Response.json({ message: "This account has no assigned role. Please contact the administrator." }, { status: 403 });
    }

    if (
      ["student", "faculty"].includes(roleName) &&
      !/^[^@\s]+@bisu\.edu\.ph$/i.test(email)
    ) {
      return Response.json(
        { code: "BISU_EMAIL_REQUIRED", message: "Student and faculty accounts can only use a verified BISU Google email ending in @bisu.edu.ph." },
        { status: 403 }
      );
    }

    if (roleName !== "admin") {
      if (roleName !== "staff" && user.status === "pending") {
        return Response.json(
          { message: "Your account is currently pending administrator approval." },
          { status: 403 }
        );
      }

      if (user.status === "rejected" || user.status === "inactive") {
        return Response.json(
          { message: "Your account is not active or has been declined. Please contact the administrator." },
          { status: 403 }
        );
      }
    }

    const { data: existingLink, error: existingLinkError } = await supabase
      .from("user_google_identities")
      .select("google_auth_user_id")
      .eq("user_id", user.user_id)
      .maybeSingle();

    if (existingLinkError) {
      console.error("Google identity link lookup error:", existingLinkError);
      return Response.json({ message: "Unable to verify this Google account link." }, { status: 500 });
    }

    if (existingLink && existingLink.google_auth_user_id !== googleUser.id) {
      return Response.json(
        { code: "GOOGLE_ACCOUNT_ALREADY_LINKED", message: "A different Google account is already linked to this registered account." },
        { status: 409 }
      );
    }

    if (!existingLink) {
      const { error: linkError } = await supabase
        .from("user_google_identities")
        .insert({ user_id: user.user_id, google_auth_user_id: googleUser.id });

      if (linkError) {
        if (linkError.code === "23505") {
          const { data: linkedAccount, error: linkedAccountError } = await supabase
            .from("user_google_identities")
            .select("user_id")
            .eq("google_auth_user_id", googleUser.id)
            .maybeSingle();

          if (linkedAccountError) {
            console.error("Google identity conflict lookup error:", linkedAccountError);
            return Response.json({ message: "Unable to verify this Google account link." }, { status: 500 });
          }
          if (linkedAccount?.user_id !== user.user_id) {
            return Response.json(
              { code: "GOOGLE_ACCOUNT_ALREADY_LINKED", message: "This Google account is already linked to another registered account." },
              { status: 409 }
            );
          }
        } else {
          console.error("Google identity link error:", linkError);
          return Response.json({ message: "Unable to link this Google account. Please try again." }, { status: 500 });
        }
      }
    }

    let roleProfile = {};
    if (roleName === "student") {
      const { data: studentProfile, error: profileError } = await supabase
        .from("student_profiles")
        .select("student_id_number")
        .eq("user_id", user.user_id)
        .maybeSingle();
      if (profileError) {
        console.error("Google student profile lookup error:", profileError);
        return Response.json({ message: "Unable to load the student profile." }, { status: 500 });
      }
      roleProfile = { student_id: studentProfile?.student_id_number || null };
    } else if (roleName === "faculty") {
      const { data: facultyProfile, error: profileError } = await supabase
        .from("faculty_profiles")
        .select("employee_id, departments(department_name)")
        .eq("user_id", user.user_id)
        .maybeSingle();
      if (profileError) {
        console.error("Google faculty profile lookup error:", profileError);
        return Response.json({ message: "Unable to load the faculty profile." }, { status: 500 });
      }
      roleProfile = {
        department: facultyProfile?.departments?.department_name || null,
        employee_id: facultyProfile?.employee_id || null,
      };
    }

    const customJwtToken = jwt.sign(
      {
        userId: user.user_id,
        role: roleName,
        userRoleId: user.user_role_id,
      },
      getJwtSecret(),
      { expiresIn: "7d" }
    );

    return Response.json({
      token: customJwtToken,
      role: roleName,
      user: {
        id: user.user_id,
        email: user.email,
        fullname: [user.fname, user.mname, user.lname, user.ext].filter(Boolean).join(" "),
        address: user.address || null,
        contact_number: user.contact_number || null,
        role: roleName,
        user_role_id: user.user_role_id,
        ...roleProfile,
      },
    });
  } catch (error) {
    console.error("Google sync error:", error);
    return Response.json(
      { message: "Unable to complete Google sign-in. Please try again." },
      { status: 500 }
    );
  }
}
