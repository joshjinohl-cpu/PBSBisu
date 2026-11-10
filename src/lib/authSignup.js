import { requireApiUser } from "@/lib/apiAuth";
import { hash } from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { getJwtSecret } from '@/lib/jwtSecret';

export async function handleSignup(req, forcedRole = null) {
  try {
    const supabase = getSupabaseAdmin();
    const {
      fname, mname, lname, ext, email: rawEmail, password, userType,
      studentId, courseId, department, employeeId, username,
    } = await req.json();
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    const normalizedUserType = forcedRole || String(userType || "").toLowerCase();

    if (forcedRole && !["student", "faculty", "external"].includes(forcedRole)) {
      return Response.json({ message: "Invalid signup endpoint" }, { status: 404 });
    }

    if (!forcedRole && !["admin", "staff"].includes(normalizedUserType)) {
      return Response.json({ message: "Use the appropriate sign-up page to create this account type." }, { status: 400 });
    }

    if (['admin','staff'].includes(normalizedUserType)) {
      await requireApiUser(req, ['admin']);
    }
    if (!['admin','staff','student','faculty','external'].includes(normalizedUserType)) {
      return Response.json({message:'Invalid account type'},{status:400});
    }
    // 1. Basic validation
    if (!fname || !lname || !email || !password || !normalizedUserType) {
      return Response.json({ message: 'Missing required fields' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ message: 'Enter a valid email address' }, { status: 400 });
    }
    if (
      ['student', 'faculty'].includes(normalizedUserType) &&
      !/^[^@\s]+@bisu\.edu\.ph$/i.test(email)
    ) {
      return Response.json(
        { code: 'BISU_EMAIL_REQUIRED', message: 'Students and faculty must register with a BISU email address ending in @bisu.edu.ph.' },
        { status: 400 }
      );
    }

    // 2. Username validation for external customers
    if (normalizedUserType === 'external') {
      if (!username) {
        return Response.json({ message: 'Username is required for external customers' }, { status: 400 });
      }
      if (username.length < 4) {
        return Response.json({ message: 'Username must be at least 4 characters' }, { status: 400 });
      }
      if (!/^[a-zA-Z0-9]+$/.test(username)) {
        return Response.json({ message: 'Username can only contain letters and numbers' }, { status: 400 });
      }
      // Check if username already exists
      const { data: existingUsername } = await supabase
        .from('users')
        .select('user_id')
        .eq('username', username.toLowerCase())
        .single();
      if (existingUsername) {
        return Response.json({ message: 'Username is already taken. Please choose another.' }, { status: 409 });
      }
    }


    // 3. Student ID validation
    if (normalizedUserType === 'student') {
      if (!studentId) {
        return Response.json({ message: 'Student ID is required' }, { status: 400 });
      }
      if (!/^\d{6}$/.test(studentId)) {
        return Response.json({ message: 'Student ID must be exactly 6 digits' }, { status: 400 });
      }
    }

    // 4. Faculty Employee ID validation
    if (normalizedUserType === 'faculty') {
      if (!employeeId) {
        return Response.json({ message: 'Employee ID is required' }, { status: 400 });
      }
      if (!/^\d{6}$/.test(employeeId)) {
        return Response.json({ message: 'Employee ID must be exactly 6 digits' }, { status: 400 });
      }
    }

    // 5. Get user_role_id from user_roles table
    const { data: roleData, error: roleError } = await supabase
      .from('user_roles')
      .select('user_role_id, role_name')
      .eq('role_name', normalizedUserType)
      .single();

    if (roleError || !roleData) {
      console.error('Role fetch error:', roleError);
      return Response.json({ message: 'Invalid account type' }, { status: 400 });
    }

    // 6. Hash password
    const hashedPassword = await hash(password, 10);

    // 7. Insert user with email_verified = false
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert([{
        fname:          fname,
        mname:          mname || null,
        lname:          lname,
        ext:            ext || null,
        email:          email,
        password:       hashedPassword,
        user_role_id:   roleData.user_role_id,
        status:         'pending',
        email_verified: false,
        username:       normalizedUserType === 'external' ? username.toLowerCase() : null,
      }])
      .select()
      .single();

    if (insertError) {
      console.error('Supabase insert error:', insertError);
      if (insertError.code === '23505') {
        if (insertError.message?.toLowerCase().includes('username')) {
          return Response.json({ message: 'Username is already taken' }, { status: 409 });
        }
        return Response.json({ message: 'Email already exists' }, { status: 409 });
      }
      return Response.json({ message: insertError.message }, { status: 400 });
    }

    // 8. Profile Creation (Student or Faculty)
    if (normalizedUserType === 'student') {
      const { error: profileError } = await supabase
        .from('student_profiles')
        .insert([{
          user_id:           newUser.user_id,
          student_id_number: studentId,
          course_id:         courseId || null
        }]);

      if (profileError) {
        console.error('student_profiles insert error:', profileError);
        await supabase.from('users').delete().eq('user_id', newUser.user_id);
        if (profileError.code === '23505') return Response.json({ message: 'Student ID already registered' }, { status: 409 });
        return Response.json({ message: 'Failed to save student profile' }, { status: 400 });
      }
    } else if (normalizedUserType === 'faculty') {
      let deptId = null;
      if (department) {
        const { data: deptData } = await supabase.from('departments').select('department_id').ilike('department_name', department).single();
        if (deptData) {
          deptId = deptData.department_id;
        } else {
          const { data: newDept } = await supabase.from('departments').insert([{ department_name: department }]).select('department_id').single();
          if (newDept) deptId = newDept.department_id;
        }
      }

      const { error: profileError } = await supabase
        .from('faculty_profiles')
        .insert([{ 
          user_id: newUser.user_id,
          department_id: deptId,
          employee_id: employeeId || null
        }]);

      if (profileError) {
        console.error('faculty_profiles insert error:', profileError);
        await supabase.from('users').delete().eq('user_id', newUser.user_id);
        return Response.json({ message: 'Failed to save faculty profile' }, { status: 400 });
      }
    }

    // 9. Generate 6-digit verification code & JWT token
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

    const verificationToken = jwt.sign(
      {
        userId: newUser.user_id,
        code: verificationCode,
        purpose: 'email_verification'
      },
      getJwtSecret(),
      { expiresIn: '15m' }
    );

    // 10. Send verification email
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
          },
        });

        await transporter.sendMail({
          from: `"PBS - Bohol Island State University" <${process.env.EMAIL_USER}>`,
          to: email,
          subject: 'Verify Your Email - PBS System',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center;">
                <h1 style="color: white; margin: 0; font-size: 24px;">Email Verification</h1>
                <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0;">PBS - Bohol Island State University</p>
              </div>
              <div style="padding: 30px;">
                <p>Hello <strong>${fname}</strong>,</p>
                <p>Thank you for creating your account! Please use the verification code below to verify your email address:</p>
                <div style="background: #f0f4ff; border: 2px solid #667eea; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
                  <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Your Verification Code</p>
                  <p style="margin: 0; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1e293b;">${verificationCode}</p>
                </div>
                <p style="color: #6b7280; font-size: 14px;">This code will expire in <strong>15 minutes</strong>. If you didn't create an account, you can safely ignore this email.</p>
              </div>
              <div style="background: #f8fafc; padding: 15px; text-align: center; border-top: 1px solid #e5e7eb;">
                <p style="margin: 0; font-size: 12px; color: #9ca3af;">Bohol Island State University - Income Generating Project</p>
              </div>
            </div>
          `,
        });
      } catch (emailErr) {
        console.error('Failed to send verification email:', emailErr);
        // Don't fail the registration if email sending fails
      }
    }

    // 11. Return response with verification token (NOT the full auth token)
    return Response.json(
      {
        message: 'Account created! Please check your email for the verification code.',
        requiresVerification: true,
        verificationToken,
        user: {
          id:    newUser.user_id,
          fname: newUser.fname,
          email: newUser.email,
          role:  roleData.role_name,
        }
      },
      { status: 201 }
    );

  } catch (error) {
    if (error.status) return Response.json({message:error.message},{status:error.status});
    console.error('Signup error:', error);
    return Response.json({ message: 'Internal server error' }, { status: 500 });
  }
}
