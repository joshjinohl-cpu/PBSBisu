import { hash } from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { supabase } from '@/lib/supabase';

export async function POST(req) {
  try {
    const { name, email, password, userType } = await req.json();

    if (!name || !email || !password) {
      return Response.json(
        { message: 'Please provide all required fields' },
        { status: 400 }
      );
    }

    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .single();

    if (existingUser) {
      return Response.json(
        { message: 'Email already registered' },
        { status: 409 }
      );
    }

    const hashedPassword = await hash(password, 10);

    const { data: user, error } = await supabase
      .from('users')
      .insert([{ name, email, password: hashedPassword, role: userType }])
      .select()
      .single();

    if (error) throw error;

    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return Response.json(
      { token, user: { id: user.id, name: user.name, email: user.email, user_type: userType } },
      { status: 201 }
    );
  } catch (error) {
    console.error('Signup error:', error);
    return Response.json(
      { message: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}