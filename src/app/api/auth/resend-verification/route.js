import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { getJwtSecret } from '@/lib/jwtSecret';

export async function POST(req) {
  try {
    const supabase = getSupabaseAdmin();
    const { email } = await req.json();

    if (!email) {
      return Response.json({ message: 'Email is required' }, { status: 400 });
    }

    // 1. Find user by email
    const { data: user, error } = await supabase
      .from('users')
      .select('user_id, fname, email_verified')
      .eq('email', email)
      .single();

    if (error || !user) {
      return Response.json({ message: 'Email not found in the system' }, { status: 404 });
    }

    if (user.email_verified) {
      return Response.json({ message: 'Email is already verified. You can sign in now.' }, { status: 400 });
    }

    // 2. Generate new 6-digit code
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

    // 3. Create new JWT
    const verificationToken = jwt.sign(
      {
        userId: user.user_id,
        code: verificationCode,
        purpose: 'email_verification'
      },
      getJwtSecret(),
      { expiresIn: '15m' }
    );

    // 4. Send email
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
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
        subject: 'New Verification Code - PBS System',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 24px;">Email Verification</h1>
              <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0;">PBS - Bohol Island State University</p>
            </div>
            <div style="padding: 30px;">
              <p>Hello <strong>${user.fname || 'User'}</strong>,</p>
              <p>Here is your new verification code:</p>
              <div style="background: #f0f4ff; border: 2px solid #667eea; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
                <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Your Verification Code</p>
                <p style="margin: 0; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1e293b;">${verificationCode}</p>
              </div>
              <p style="color: #6b7280; font-size: 14px;">This code will expire in <strong>15 minutes</strong>. If you didn't request this, you can safely ignore this email.</p>
            </div>
            <div style="background: #f8fafc; padding: 15px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">Bohol Island State University - Income Generating Project</p>
            </div>
          </div>
        `,
      });
    } else {
      console.warn('Email credentials not configured. Cannot send verification email.');
    }

    return Response.json({
      success: true,
      verificationToken,
      message: 'New verification code sent to your email.'
    }, { status: 200 });

  } catch (error) {
    console.error('Resend verification error:', error);
    return Response.json({ message: 'Internal server error' }, { status: 500 });
  }
}
