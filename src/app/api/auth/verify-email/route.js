import jwt from 'jsonwebtoken';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { getJwtSecret } from '@/lib/jwtSecret';

export async function POST(req) {
  try {
    const supabase = getSupabaseAdmin();
    const { verificationToken, code } = await req.json();

    if (!verificationToken || !code) {
      return Response.json({ message: 'Missing verification token or code' }, { status: 400 });
    }

    // 1. Decode the verification token
    const jwtSecret = getJwtSecret();
    let decoded;
    try {
      decoded = jwt.verify(verificationToken, jwtSecret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return Response.json({ message: 'Verification code has expired. Please request a new one.' }, { status: 400 });
      }
      return Response.json({ message: 'Invalid verification token' }, { status: 400 });
    }

    if (decoded.purpose !== 'email_verification') {
      return Response.json({ message: 'Invalid verification token' }, { status: 400 });
    }

    // 2. Check if code matches
    if (decoded.code !== code.trim()) {
      return Response.json({ message: 'Invalid verification code. Please try again.' }, { status: 400 });
    }

    // 3. Update user's email_verified status
    const { error: updateError } = await supabase
      .from('users')
      .update({ email_verified: true })
      .eq('user_id', decoded.userId);

    if (updateError) {
      console.error('Failed to update email verification:', updateError);
      return Response.json({ message: 'Failed to verify email' }, { status: 500 });
    }

    return Response.json({ 
      success: true, 
      message: 'Email verified successfully! You can now sign in.' 
    }, { status: 200 });

  } catch (error) {
    console.error('Verify email error:', error);
    return Response.json({ message: 'Internal server error' }, { status: 500 });
  }
}
