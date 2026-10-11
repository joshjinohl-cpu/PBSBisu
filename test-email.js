// Quick test to verify email credentials
const nodemailer = require('nodemailer');
require('dotenv').config({ path: '.env.local' });

async function testEmail() {
  console.log('=== Email Credentials Test ===');
  console.log('EMAIL_USER:', process.env.EMAIL_USER);
  console.log('EMAIL_PASS:', process.env.EMAIL_PASS ? '****' + process.env.EMAIL_PASS.slice(-4) : 'NOT SET');
  console.log('');

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    console.log('Verifying connection...');
    await transporter.verify();
    console.log('✅ SUCCESS! Email credentials are working!');
    
    // Send a test email to yourself
    await transporter.sendMail({
      from: `"PBS Test" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      subject: 'Test Email - PBS System',
      text: 'If you received this, email sending works!',
    });
    console.log('✅ Test email sent to', process.env.EMAIL_USER);
    
  } catch (error) {
    console.error('❌ FAILED:', error.message);
    console.log('');
    console.log('Possible fixes:');
    console.log('1. Make sure the App Password was created for this exact Gmail account');
    console.log('2. Make sure 2-Step Verification is ON for this Gmail');
    console.log('3. Try generating a new App Password');
  }
}

testEmail();
