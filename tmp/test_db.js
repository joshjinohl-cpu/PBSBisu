const { createClient } = require('@supabase/supabase-js');
const { hash } = require('bcryptjs');
const jwt = require('jsonwebtoken');

const supabaseUrl = 'https://hoksknomgsoctesbmond.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhva3Nrbm9tZ3NvY3Rlc2Jtb25kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Nzk1MDUsImV4cCI6MjA4NjA1NTUwNX0.HoBuyfgIYNlevP6NCr03y3LEwdiCHlOa_QIHfJXlzRA';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testSignup() {
  const body = {
    fname: 'Test',
    lname: 'External',
    email: 'test_full_diag_' + Date.now() + '@example.com',
    password: 'password123',
    userType: 'external'
  };

  try {
    console.log('1. Checking role...');
    const { data: roleData, error: roleError } = await supabase
      .from('user_roles')
      .select('user_role_id, role_name')
      .eq('role_name', body.userType.toLowerCase())
      .single();

    if (roleError || !roleData) {
      console.error('Role error:', roleError);
      return;
    }
    console.log('Role found:', roleData);

    console.log('2. Hashing password...');
    const hashedPassword = await hash(body.password, 10);

    console.log('3. Inserting user...');
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert([{
        fname: body.fname,
        lname: body.lname,
        email: body.email,
        password: hashedPassword,
        user_role_id: roleData.user_role_id,
        status: 'active'
      }])
      .select()
      .single();

    if (insertError) {
      console.error('Insert error:', insertError);
      return;
    }
    console.log('User inserted:', newUser.user_id);

    console.log('4. Generating JWT...');
    const token = jwt.sign(
      { userId: newUser.user_id, role: roleData.role_name },
      'test-secret',
      { expiresIn: '7d' }
    );
    console.log('Signup SUCCESS. Token generated.');

  } catch (err) {
    console.error('Catch error:', err.message);
  }
}

testSignup();
