import { compare } from "bcryptjs";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "@/lib/jwtSecret";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";


export async function POST(req) {
  try {
    const supabase = getSupabaseAdmin();
    const { identifier, password, loginType } = await req.json();

    if (!identifier || !password || !loginType) {
      return Response.json({ message: "Missing required fields" }, { status: 400 });
    }

    let userId = null;

    // 1. Find user based on login type
    if (loginType === "campus") {
      // Lookup by student_id_number in student_profiles
      const { data: studentProfile, error: studentError } = await supabase
        .from("student_profiles")
        .select("user_id")
        .eq("student_id_number", identifier)
        .maybeSingle();

      if (studentProfile) {
        userId = studentProfile.user_id;
      } else {
        // Fallback: Lookup by employee_id in faculty_profiles
        const { data: facultyProfile, error: facultyError } = await supabase
          .from("faculty_profiles")
          .select("user_id")
          .eq("employee_id", identifier)
          .maybeSingle();

        if (facultyProfile) {
          userId = facultyProfile.user_id;
        } else {
          return Response.json({ message: "Invalid ID Number or Password" }, { status: 401 });
        }
      }

    } else if (loginType === "external") {
      // Lookup by username in users table
      const { data: user, error } = await supabase
        .from("users")
        .select("user_id")
        .eq("username", identifier.toLowerCase())
        .single();

      if (error || !user) {
        return Response.json({ message: "Invalid Username or Password" }, { status: 401 });
      }
      userId = user.user_id;

    } else {
      return Response.json({ message: "Invalid login type" }, { status: 400 });
    }

    // 2. Get full user data with joins
    const { data: user, error: userError } = await supabase
      .from("users")
      .select(`
        user_id, email, password, fname, mname, lname, ext, address, contact_number, email_verified, status,
        user_role_id,
        user_roles!inner(role_name)
      `)
      .eq("user_id", userId)
      .single();

    if (userError || !user) {
      return Response.json({ message: "Invalid credentials" }, { status: 401 });
    }

    // 3. Check email verification
    if (!user.email_verified) {
      return Response.json({ 
        message: "Please verify your email first. Check your inbox for the verification code.",
        requiresVerification: true,
        email: user.email
      }, { status: 403 });
    }

    // 4. Check approval state and reject inactive non-admin accounts
    const roleName = user.user_roles?.role_name?.toLowerCase() || "customer";
    if (roleName !== "admin") {
      if (roleName !== "staff" && user.status === "pending") {
        return Response.json({
          message: "Your account is currently pending administrator approval. You will receive an email once your account is approved.",
          status: "pending"
        }, { status: 403 });
      }

      if (user.status === "rejected" || user.status === "inactive") {
        return Response.json({
          message: "Your account is not active or has been declined. Please contact the administrator for assistance.",
          status: "inactive"
        }, { status: 403 });
      }
    }

    // 4. Compare hashed password
    const isPasswordCorrect = await compare(password, user.password);
    if (!isPasswordCorrect) {
      return Response.json({ message: "Invalid credentials" }, { status: 401 });
    }

    // 5. Build response data (roleName already resolved above)
    
    let roleProfile = {};
    if (roleName === "student") {
      const { data: studentProfile, error: profileError } = await supabase
        .from("student_profiles")
        .select("student_id_number")
        .eq("user_id", user.user_id)
        .maybeSingle();
      if (profileError) throw profileError;
      roleProfile = { student_id: studentProfile?.student_id_number || null };
    } else if (roleName === "faculty") {
      const { data: facultyProfile, error: profileError } = await supabase
        .from("faculty_profiles")
        .select("employee_id, departments(department_name)")
        .eq("user_id", user.user_id)
        .maybeSingle();
      if (profileError) throw profileError;
      roleProfile = {
        department: facultyProfile?.departments?.department_name || null,
        employee_id: facultyProfile?.employee_id || null,
      };
    }

    // 6. Generate JWT
    const token = jwt.sign(
      { 
        userId: user.user_id, 
        role: roleName, 
        userRoleId: user.user_role_id 
      },
      getJwtSecret(),
      { expiresIn: "7d" }
    );

    return Response.json(
      {
        token,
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
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Signin error:", error);
    return Response.json(
      { message: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
