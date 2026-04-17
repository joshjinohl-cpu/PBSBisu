import { hash } from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { supabase } from '@/lib/supabase';

export async function POST(req) {
  try {
    const { fname, mname, lname, ext, email, password, userType, studentId, department, employeeId } = await req.json();

    // 1. Validation
    if (!fname || !lname || !email || !password || !userType) {
      return Response.json({ message: 'Missing required fields' }, { status: 400 });
    }

    if (userType.toLowerCase() === 'student') {
      if (!studentId) {
        return Response.json({ message: 'Student ID is required' }, { status: 400 });
      }
      if (!/^\d{6}$/.test(studentId)) {
        return Response.json({ message: 'Student ID must be exactly 6 digits' }, { status: 400 });
      }
    }

    // 2. Get user_role_id from user_roles table
    const { data: roleData, error: roleError } = await supabase
      .from('user_roles')                        // ← was user_types
      .select('user_role_id, role_name')         // ← was user_type_id, type_name
      .eq('role_name', userType.toLowerCase())   // ← was type_name
      .single();

    if (roleError || !roleData) {
      console.error('Role fetch error:', roleError);
      return Response.json({ message: 'Invalid account type' }, { status: 400 });
    }

    // 3. Hash password
    const hashedPassword = await hash(password, 10);

    // 4. Insert user with user_role_id
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert([{
        fname:        fname,
        mname:        mname || null,
        lname:        lname,
        ext:          ext || null,
        email:        email,
        password:     hashedPassword,
        user_role_id: roleData.user_role_id,    // ← was user_type_id
        status:       'active'
      }])
      .select()
      .single();

    if (insertError) {
      console.error('Supabase insert error:', insertError);
      if (insertError.code === '23505') {
        return Response.json({ message: 'Email already exists' }, { status: 409 });
      }
      return Response.json({ message: insertError.message }, { status: 400 });
    }

    // 5. Profile Creation (Student or Faculty)
    if (userType.toLowerCase() === 'student') {
      const { error: profileError } = await supabase
        .from('student_profiles')
        .insert([{
          user_id:           newUser.user_id,
          student_id_number: studentId
        }]);

      if (profileError) {
        console.error('student_profiles insert error:', profileError);
        await supabase.from('users').delete().eq('user_id', newUser.user_id);
        if (profileError.code === '23505') return Response.json({ message: 'Student ID already registered' }, { status: 409 });
        return Response.json({ message: 'Failed to save student profile' }, { status: 400 });
      }
    } else if (userType.toLowerCase() === 'faculty') {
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

    // 6. Generate JWT with role info
    const token = jwt.sign(
      {
        userId:     newUser.user_id,
        userRole:   roleData.role_name,         // ← was userType / type_name
        userRoleId: roleData.user_role_id       // ← was userTypeId
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    // 7. Return response
    return Response.json(
      {
        token,
        user: {
          id:           newUser.user_id,
          fname:        newUser.fname,
          mname:        newUser.mname,
          lname:        newUser.lname,
          ext:          newUser.ext,
          email:        newUser.email,
          role:         roleData.role_name,     // frontend reads this as "role"
          user_role_id: roleData.user_role_id,
          student_id:   userType.toLowerCase() === 'student' ? studentId : null
        }
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('Signup error:', error);
    return Response.json({ message: 'Internal server error' }, { status: 500 });
  }
}