import { hash } from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { supabase } from '@/lib/supabase';

export async function POST(req) {
  try {
    const { name, email, password, userType } = await req.json();

    // 1. Validation: Siguraduhing may laman lahat
    if (!name || !email || !password || !userType) {
      return Response.json({ message: 'Missing required fields' }, { status: 400 });
    }

    // 2. I-hash ang password para secure
    const hashedPassword = await hash(password, 10);

    // 3. Insert sa Database. Hayaan ang Postgres na gumawa ng integer user_id.
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert([{ 
        fullname: name,    // Column name base sa schema mo
        email: email, 
        password: hashedPassword, 
        role: userType.toLowerCase(), // Fix para sa ENUM error
        status: 'active'
      }])
      .select()
      .single();

    // I-handle ang database errors (gaya ng duplicate email)
    if (insertError) {
      console.error("Supabase Error:", insertError);
      if (insertError.code === '23505') {
        return Response.json({ message: 'Email already exists' }, { status: 409 });
      }
      return Response.json({ message: insertError.message }, { status: 400 });
    }

    // 4. Token Generation: Isama ang role sa payload
    const token = jwt.sign(
      { userId: newUser.user_id, role: newUser.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    // 5. FINAL RESPONSE: Isama ang role para sa frontend redirect
    return Response.json(
      { 
        token, 
        user: { 
          id: newUser.user_id, 
          name: newUser.fullname,
          role: newUser.role // Napaka-importante nito para sa 'toLowerCase' fix
        } 
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('Signup error:', error);
    return Response.json({ message: 'Internal server error' }, { status: 500 });
  }
}