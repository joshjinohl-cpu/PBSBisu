import { compare } from "bcryptjs";
import jwt from "jsonwebtoken";
import { supabase } from "@/lib/supabase";


export async function POST(req) {
  try {
    const { email, password } = await req.json();

    // 1. Kunin ang user kasama ang role at profile data gamit ang joins
    const { data: user, error } = await supabase
      .from("users")
      .select(`
        user_id, email, password, fname, mname, lname, ext, 
        user_role_id,
        user_roles!inner(role_name),
        student_profiles(student_id_number),
        faculty_profiles(employee_id, departments(department_name))
      `)
      .eq("email", email)
      .single();

    if (error || !user) {
      return Response.json({ message: "Invalid credentials" }, { status: 401 });
    }

    // 2. Compare hashed password
    const isPasswordCorrect = await compare(password, user.password);
    if (!isPasswordCorrect) {
      return Response.json({ message: "Invalid credentials" }, { status: 401 });
    }

    // 3. Isama ang role at type sa JWT payload
    const roleName = user.user_roles?.role_name || "customer";
    
    // Validate whether the relation is an array or a 1:1 scalar object
    const sp = Array.isArray(user.student_profiles) ? user.student_profiles[0] : user.student_profiles;
    const fp = Array.isArray(user.faculty_profiles) ? user.faculty_profiles[0] : user.faculty_profiles;
    
    const studentId = sp?.student_id_number || null;
    const facultyData = fp || null;

    const token = jwt.sign(
      { 
        userId: user.user_id, 
        role: roleName, 
        userRoleId: user.user_role_id 
      },
      process.env.JWT_SECRET || 'your-fallback-secret',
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
          role: roleName,
          user_role_id: user.user_role_id,
          student_id: studentId,
          department: facultyData?.departments?.department_name || null,
          employee_id: facultyData?.employee_id || null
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