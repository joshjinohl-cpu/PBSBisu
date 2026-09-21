import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // Check if column already exists by trying to select it
    const { error: checkError } = await supabaseAdmin
      .from('products')
      .select('last_year_price')
      .limit(1);

    if (!checkError) {
      return NextResponse.json({ message: 'Column last_year_price already exists!' });
    }

    // Column doesn't exist — we need to add it
    // Use the SQL endpoint via management API
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/`,
      {
        method: 'POST',
        headers: {
          'apikey': process.env.SUPABASE_SERVICE_ROLE_KEY,
          'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
      }
    );

    return NextResponse.json({ 
      message: 'Column does not exist yet. Please add it manually in Supabase SQL Editor.',
      sql: 'ALTER TABLE products ADD COLUMN IF NOT EXISTS last_year_price NUMERIC DEFAULT 0;',
      instructions: 'Go to your Supabase Dashboard > SQL Editor > Run the above SQL query.'
    });

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
