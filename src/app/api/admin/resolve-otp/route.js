import { hash } from "bcryptjs";
import nodemailer from "nodemailer";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(request) {
  try {
    const actor = await requireApiUser(request, ["admin"]);
    const { requestId, newPassword } = await request.json();
    const parsedRequestId = Number(requestId);
    if (!Number.isSafeInteger(parsedRequestId) || parsedRequestId <= 0 || typeof newPassword !== "string" || newPassword.length < 8) {
      return Response.json({ message: "A valid request and a password of at least 8 characters are required." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const passwordHash = await hash(newPassword, 10);
    const { data, error } = await supabase.rpc("resolve_password_reset_request", {
      p_request_id: parsedRequestId,
      p_password_hash: passwordHash,
      p_resolved_by: actor.userId,
    });
    if (error) {
      if (error.code === "P0002") {
        return Response.json({ message: "Pending request not found or already resolved." }, { status: 404 });
      }
      throw error;
    }

    const resolvedUser = Array.isArray(data) ? data[0] : data;
    if (!resolvedUser?.email) {
      return Response.json({ message: "Password was reset, but the account email could not be loaded." }, { status: 200 });
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return Response.json({
        message: "Password updated, but email could not be sent. Please notify the user manually.",
      });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });

    try {
      await transporter.sendMail({
        from: `"PBS BISU Support" <${process.env.EMAIL_USER}>`,
        to: resolvedUser.email,
        subject: "Your New Password for PBS BISU",
        text: `Hello${resolvedUser.fname ? ` ${resolvedUser.fname}` : ""},\n\nYour password has been reset by the administrator. Your temporary password is: ${newPassword}\n\nPlease log in and change it as soon as possible.\n\nPBS BISU Team`,
        html: `<p>Hello${resolvedUser.fname ? ` ${resolvedUser.fname}` : ""},</p><p>Your password has been reset by the administrator. Your temporary password is:</p><p><strong>${newPassword}</strong></p><p>Please log in and change it as soon as possible.</p>`,
      });
    } catch (emailError) {
      console.error("Password reset email failed:", emailError);
      return Response.json({
        message: "Password updated successfully, but failed to send email. Please notify the user manually.",
      });
    }

    return Response.json({ message: "Password updated and email sent successfully!" });
  } catch (error) {
    if (error?.name === "ApiAuthError") return apiAuthErrorResponse(error);
    console.error("Resolve password reset request error:", error);
    return Response.json({ message: "Failed to resolve password reset request." }, { status: 500 });
  }
}
