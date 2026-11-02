import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}[character]));

export async function POST(req) {
  try {
    await requireApiUser(req, ["admin", "staff"]);
    const body = await req.json();
    const { type } = body;

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return NextResponse.json({ error: "Email credentials not configured" }, { status: 400 });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    let mailOptions;

    // ─── ACCOUNT APPROVED ───
    if (type === "account_approved") {
      const { customerName, customerEmail } = body;

      if (!customerEmail) {
        return NextResponse.json({ error: "No customer email provided" }, { status: 400 });
      }

      const name = customerName || "Customer";
      const loginUrl = `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/signin`;

      mailOptions = {
        from: `"Bohol Island State University - PBS" <${process.env.EMAIL_USER}>`,
        to: customerEmail,
        subject: "Your Account Has Been Approved! - PBS BISU",
        text: `Hello ${name},\n\nGreat news! Your PBS account has been approved by the administrator.\n\nYou can now log in to your account and freely browse products, make reservations, and place orders.\n\nLog in here: ${loginUrl}\n\nThank you,\nBohol Island State University - Income Generating Project (PBS)`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 30px; background: #ffffff;">
            <div style="text-align: center; margin-bottom: 24px;">
              <h2 style="color: #16a34a; margin: 0 0 6px 0; font-size: 24px;">🎉 Account Approved!</h2>
              <p style="color: #64748b; margin: 0; font-size: 14px;">Bohol Island State University — Production & Business Services</p>
            </div>
            
            <p style="font-size: 15px; color: #1e293b;">Hello <strong>${name}</strong>,</p>
            <p style="font-size: 14px; color: #334155; line-height: 1.6;">
              Great news! Your PBS account registration has been reviewed and <strong style="color: #16a34a;">approved</strong> by the administrator.
            </p>
            <p style="font-size: 14px; color: #334155; line-height: 1.6;">
              You are now free to log in, browse our complete catalog of fresh produce and auxiliary services, and place orders anytime.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${loginUrl}" style="background: #2563eb; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px; display: inline-block;">
                Log In to Your Account
              </a>
            </div>

            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
            <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 0;">
              Bohol Island State University — Income Generating Project (PBS)
            </p>
          </div>
        `,
      };

    // ─── SERVICE INQUIRY ACCEPTED ───
    } else if (type === "service_inquiry_accepted") {
      const inquiryId = Number(body.inquiryId);
      if (!Number.isSafeInteger(inquiryId) || inquiryId < 1) {
        return NextResponse.json({ error: "Invalid service inquiry." }, { status: 400 });
      }

      const supabase = getSupabaseAdmin();
      const { data: inquiry, error: inquiryError } = await supabase
        .from("service_inquiries")
        .select("id, user_id, quantity, users(email, fname, lname), auxiliary_services(name, price)")
        .eq("id", inquiryId)
        .maybeSingle();
      if (inquiryError) throw inquiryError;
      if (!inquiry) return NextResponse.json({ error: "Service inquiry not found." }, { status: 404 });

      const customerEmail = inquiry.users?.email;
      if (!customerEmail) {
        return NextResponse.json({ error: "Could not retrieve customer email." }, { status: 404 });
      }

      const customerName = [inquiry.users?.fname, inquiry.users?.lname].filter(Boolean).join(" ") || "Customer";
      const serviceName = inquiry.auxiliary_services?.name || "Requested service";
      const safeCustomerName = escapeHtml(customerName);
      const safeServiceName = escapeHtml(serviceName);
      const quantity = Number(inquiry.quantity || 1);
      const total = Number(inquiry.auxiliary_services?.price || 0) * quantity;
      const inquiryCode = `INQ-${String(inquiry.id).padStart(4, "0")}`;

      mailOptions = {
        from: `"Bohol Island State University - PBS" <${process.env.EMAIL_USER}>`,
        to: customerEmail,
        subject: `Service Inquiry Accepted - ${inquiryCode}`,
        text: `Hello ${customerName},\n\nYour service inquiry (${inquiryCode}) for ${serviceName} has been accepted by PBS staff.\n\nQuantity: ${quantity}\nEstimated total: ₱${total.toLocaleString("en-PH", { minimumFractionDigits: 2 })}\n\nPlease contact or visit the PBS office for the next steps.\n\nBohol Island State University - Income Generating Project (PBS)`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; background: #ffffff;">
            <h2 style="color: #16a34a; text-align: center;">Service Inquiry Accepted</h2>
            <p>Hello <strong>${safeCustomerName}</strong>,</p>
            <p>Your service inquiry <strong>${inquiryCode}</strong> has been accepted by PBS staff.</p>
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 18px 0;">
              <p style="margin: 5px 0;"><strong>Service:</strong> ${safeServiceName}</p>
              <p style="margin: 5px 0;"><strong>Quantity:</strong> ${quantity}</p>
              <p style="margin: 5px 0;"><strong>Estimated total:</strong> ₱${total.toLocaleString("en-PH", { minimumFractionDigits: 2 })}</p>
            </div>
            <p>Please contact or visit the PBS office for the next steps.</p>
            <p style="font-size: 12px; color: #64748b; text-align: center; margin-top: 24px;">Bohol Island State University - Income Generating Project (PBS)</p>
          </div>
        `,
      };

    // ─── FISH REQUEST APPROVED ───
    } else if (type === "fish_request") {
      const { customerName, productName, quantity, pickupSchedule, directEmail, userId } = body;

      // Use directEmail if provided, otherwise look up from DB
      let customerEmail = directEmail;
      if (!customerEmail && userId) {
        const supabase = getSupabaseAdmin();
        const { data: profile } = await supabase.from('users').select('email, fname').eq('user_id', userId).single();
        customerEmail = profile?.email;
      }

      if (!customerEmail) {
        return NextResponse.json({ error: "No customer email found" }, { status: 404 });
      }

      const name = customerName || "Customer";

      mailOptions = {
        from: `"Bohol Island State University" <${process.env.EMAIL_USER}>`,
        to: customerEmail,
        subject: `Fish Order Request Approved - ${productName || "Fish Product"}`,
        text: `Hello ${name},\n\nGreat news! Your request for ${quantity || ""} kg of ${productName || "Fish Product"} has been approved.\n\nPickup Schedule: ${pickupSchedule}\n\nPlease make sure to pick up your order on time. If you have any questions, contact us directly.\n\nBohol Island State University - Income Generating Project`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
            <h2 style="color: #16a34a; text-align: center;">🐟 Fish Order Approved!</h2>
            <p>Hello <strong>${name}</strong>,</p>
            <p>Great news! Your request has been <strong style="color: #16a34a;">approved</strong> by the admin.</p>
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 15px; margin: 15px 0;">
              <p style="margin: 5px 0;"><strong>Product:</strong> ${productName || "Fish Product"}</p>
              <p style="margin: 5px 0;"><strong>Quantity:</strong> ${quantity || "—"} kg</p>
              <p style="margin: 5px 0;"><strong>Pickup Schedule:</strong> ${pickupSchedule}</p>
            </div>
            <p>Please make sure to pick up your order on time. If you have any questions, feel free to contact us directly.</p>
            <hr style="border-top: 1px solid #e5e7eb; margin: 20px 0;" />
            <p style="font-size: 12px; color: #6b7280; text-align: center;">
              Bohol Island State University - Income Generating Project
            </p>
          </div>
        `,
      };

    // ─── ORDER CONFIRMED (default) ───
    } else {
      const { userId, orderId, trackingId, customerName, total } = body;

      if (!userId) {
        return NextResponse.json({ error: "Missing userId" }, { status: 400 });
      }

      const supabase = getSupabaseAdmin();
      const { data: profile } = await supabase.from('users').select('email, fname, lname').eq('user_id', userId).single();
      const customerEmail = profile?.email;

      if (!customerEmail) {
        return NextResponse.json({ error: "Could not retrieve customer email" }, { status: 404 });
      }

      const displayOrderId = trackingId || `#${orderId}`;

      mailOptions = {
        from: `"Bohol Island State University" <${process.env.EMAIL_USER}>`,
        to: customerEmail,
        subject: `Order Confirmed - IGP ${displayOrderId}`,
        text: `Hello ${customerName || profile?.fname || "Customer"},\n\nGreat news! Your order (${displayOrderId}) has been successfully confirmed and is now being processed.\n\nTotal Amount: ₱${Number(total || 0).toLocaleString("en-PH", { minimumFractionDigits: 2 })}\n\nYou can now prepare to pick up your order or wait for further instructions from our staff.\n\nBohol Island State University - Income Generating Project`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
            <h2 style="color: #2563eb; text-align: center;">Order Confirmed!</h2>
            <p>Hello <strong>${customerName || profile?.fname || "Customer"}</strong>,</p>
            <p>Great news! Your order (<strong>${displayOrderId}</strong>) has been successfully confirmed and is now being processed.</p>
            <p><strong>Total Amount:</strong> ₱${Number(total || 0).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</p>
            <br/>
            <p>You can now prepare to pick up your order or wait for further instructions from our staff.</p>
            <hr style="border-top: 1px solid #e5e7eb; margin: 20px 0;" />
            <p style="font-size: 12px; color: #6b7280; text-align: center;">
              Bohol Island State University - Income Generating Project
            </p>
          </div>
        `,
      };
    }

    const info = await transporter.sendMail(mailOptions);
    console.log("[send-email] Email sent:", info.messageId, "to:", mailOptions.to);
    return NextResponse.json({ success: true, messageId: info.messageId, sentTo: mailOptions.to });
  } catch (error) {
    console.error("[send-email] Error:", error);
    return NextResponse.json({ error: error.message || "Failed to send email" }, { status: error.status || 500 });
  }
}
