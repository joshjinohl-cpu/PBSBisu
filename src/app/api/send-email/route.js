import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { createClient } from "@supabase/supabase-js";

export async function POST(req) {
  try {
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

    // ─── FISH REQUEST APPROVED ───
    if (type === "fish_request") {
      const { customerName, productName, quantity, pickupSchedule, directEmail, userId } = body;

      // Use directEmail if provided, otherwise look up from DB
      let customerEmail = directEmail;
      if (!customerEmail && userId) {
        const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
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

      const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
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
    return NextResponse.json({ error: error.message || "Failed to send email" }, { status: 500 });
  }
}
