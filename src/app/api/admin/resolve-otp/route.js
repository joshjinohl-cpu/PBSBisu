import { hash } from "bcryptjs";
import nodemailer from "nodemailer";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req) {
  try {
    await requireApiUser(req, ["admin"]);
    const supabase = getSupabaseAdmin();
    const { requestId, email, newPassword } = await req.json();

    if (!requestId || !email || !newPassword) {
      return Response.json({ message: "Missing required fields" }, { status: 400 });
    }

    // 1. Hash the new password
    const hashedPassword = await hash(newPassword, 10);

    // 2. Update the user's password and status in the users table
    const { error: updateError } = await supabase
      .from("users")
      .update({ 
        password: hashedPassword,
        otp_request_status: "Resolved"
      })
      .eq("email", email);

    if (updateError) {
      console.error("Update password error:", updateError);
      return Response.json({ message: "Failed to update password in database" }, { status: 500 });
    }

    // 4. Send the email using nodemailer
    // Ensure that EMAIL_USER and EMAIL_PASS are set in .env.local
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return Response.json({ 
        message: "Password updated, but email could not be sent (Email credentials missing in .env.local). Please notify the user manually." 
      }, { status: 200 });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptions = {
      from: `"PBS BISU Support" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Your New Password for PBS BISU",
      text: `Hello,\n\nYour password has been successfully reset by the admin.\n\nYour new password is: ${newPassword}\n\nPlease log in and change your password as soon as possible.\n\nThank you,\nPBS BISU Team`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
          <div style="background-color: #4F46E5; color: white; padding: 20px; text-align: center;">
            <h2 style="margin: 0;">Password Reset Successful</h2>
          </div>
          <div style="padding: 20px;">
            <p>Hello,</p>
            <p>Your password for your PBS BISU account has been successfully reset by the admin.</p>
            <div style="background-color: #F3F4F6; padding: 15px; border-radius: 5px; margin: 20px 0; text-align: center;">
              <p style="margin: 0; color: #6B7280; font-size: 0.9em;">Your new temporary password is:</p>
              <strong style="font-family: monospace; font-size: 1.5em; color: #111827; letter-spacing: 2px;">${newPassword}</strong>
            </div>
            <p>Please log in using this password and <strong>change your password</strong> immediately in your account settings for security purposes.</p>
            <br>
            <p style="margin-bottom: 0;">Thank you,<br><strong>PBS BISU Admin Team</strong></p>
          </div>
        </div>
      `
    };

    try {
      await transporter.sendMail(mailOptions);
    } catch (emailError) {
      console.error("Error sending email:", emailError);
      return Response.json({ 
        message: "Password updated successfully, but failed to send email. Check your Gmail App Password." 
      }, { status: 200 }); // Status 200 because the core action (reset password) succeeded
    }

    return Response.json({ message: "Password updated and email sent successfully!" }, { status: 200 });

  } catch (error) {
    if (error?.name === "ApiAuthError") return apiAuthErrorResponse(error);
    console.error("Resolve OTP Error:", error);
    return Response.json({ message: "Internal server error" }, { status: 500 });
  }
}
