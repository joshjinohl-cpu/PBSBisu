import { compare } from "bcryptjs";
import jwt from "jsonwebtoken";
import { supabase } from "@/lib/supabase";


export async function POST(req) {
  try {
    const { email, password } = await req.json();

    // 1. Kunin ang user kasama ang password field para sa comparison
    const { data: user, error } = await supabase
      .from("users")
      .select("user_id, email, password, role, fullname")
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

    // 3. Isama ang role sa JWT payload
    const token = jwt.sign(
      { userId: user.user_id, role: user.role },
      process.env.JWT_SECRET || 'your-fallback-secret',
      { expiresIn: "7d" }
    );

    return Response.json(
      {
        token,
        role: user.role,
        user: { 
          id: user.user_id, 
          email: user.email,
          fullname: user.fullname 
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