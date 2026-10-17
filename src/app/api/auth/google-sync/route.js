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

    const token = authHeader.split(" ")[1];

    // 1. Verify the Google access token by getting the user from Supabase auth
    const { data: { user: googleUser }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !googleUser) {
      return Response.json({ message: "Invalid Google session" }, { status: 401 });
    }

    const email = googleUser.email;
    const fullName = googleUser.user_metadata?.full_name || googleUser.user_metadata?.name || "";
    
    // Split full name into parts
    const nameParts = fullName.split(" ");
    const fname = nameParts[0] || "Google";
    const lname = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "User";

    // 2. Check if user exists in custom 'users' table
    let { data: existingUser, error: findError } = await supabase
      .from("users")
      .select(`
        user_id, email, fname, mname, lname, ext, address, contact_number,
        user_role_id,
        user_roles!inner(role_name)
      `)
      .eq("email", email)
      .single();

    let finalUser = existingUser;
    let roleName = existingUser?.user_roles?.role_name;

    // 3. If user does NOT exist, create them automatically
    if (!existingUser) {
      // Determine role based on email domain
      const targetRoleName = email.endsWith('@bisu.edu.ph') ? 'student' : 'external';

      // Find the user_role_id for the determined role
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('user_role_id, role_name')
        .eq('role_name', targetRoleName)
        .single();

      if (roleError || !roleData) {
        return Response.json({ message: 'Default role not found in database' }, { status: 500 });
      }

      // Generate a random secure password for the manual auth bypass 
      // (They log in with Google, but DB requires a password field)
      const crypto = require('crypto');
      const randomPassword = crypto.randomBytes(16).toString('hex');
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash(randomPassword, 10);

      // Auto-generate a username for external users (e.g. from email juan@gmail.com -> juan_gmail)
      let generatedUsername = null;
      if (targetRoleName === 'external') {
        const emailPrefix = email.split('@')[0];
        const randomSuffix = Math.floor(1000 + Math.random() * 9000);
        generatedUsername = `${emailPrefix}_${randomSuffix}`.toLowerCase();
      }

      const { data: newUser, error: insertError } = await supabase
        .from('users')
        .insert([{
          fname:        fname,
          lname:        lname,
          email:        email,
          password:     hashedPassword,
          user_role_id: roleData.user_role_id,
          status:       'active',
          email_verified: true,
          username:     generatedUsername
        }])
        .select()
        .single();

      if (insertError) {
        console.error("Error creating Google user in custom table:", insertError);
        return Response.json({ message: 'Failed to create user profile' }, { status: 500 });
      }

      finalUser = newUser;
      roleName = roleData.role_name;
    }

    // 4. Generate custom JWT token for internal routing (same as regular signin)
    const customJwtToken = jwt.sign(
      { 
        userId: finalUser.user_id, 
        role: roleName, 
        userRoleId: finalUser.user_role_id 
      },
      getJwtSecret(),
      { expiresIn: "7d" }
    );

    // 5. Return success payload
    return Response.json(
      {
        token: customJwtToken,
        role: roleName,
        user: { 
          id: finalUser.user_id, 
          email: finalUser.email,
          fullname: [finalUser.fname, finalUser.mname, finalUser.lname, finalUser.ext].filter(Boolean).join(" "),
          address: finalUser.address || null,
          contact_number: finalUser.contact_number || null,
          role: roleName,
          user_role_id: finalUser.user_role_id,
        },
      },
      { status: 200 }
    );

  } catch (error) {
    console.error("Google sync error:", error);
    return Response.json(
      { message: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
