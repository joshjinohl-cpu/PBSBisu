require('dotenv').config({ path: '.env.local' });
const nodemailer = require('nodemailer');

async function testEmail() {
  console.log("EMAIL_USER:", process.env.EMAIL_USER);
  console.log("EMAIL_PASS:", process.env.EMAIL_PASS ? "SET (" + process.env.EMAIL_PASS.length + " chars)" : "NOT SET");

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  try {
    const info = await transporter.sendMail({
      from: `PBS Test <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER, // send to yourself as test
      subject: "Test Email - PBS Order System",
      html: "<h2>Test email working!</h2><p>Kung nakita mo ito, gumana na ang email system.</p>",
    });
    console.log("SUCCESS! Email sent:", info.messageId);
  } catch (err) {
    console.error("FAILED:", err.message);
  }
}
testEmail();
